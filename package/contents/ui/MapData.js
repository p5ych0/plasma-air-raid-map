// SPDX-License-Identifier: MIT
.pragma library

// Fixed moves of label points, in projected map units [x, y]; a negative y is north.
// The centroid labels of Хмельницька and Тернопільська overlap (#8), and so do the
// labels of Волинська and Рівненська at 1280x720 and 1366x768 (#18). The centroid of
// the crescent of Одеська is outside the oblast (#18).
const LABEL_OFFSETS = {"хмельницька": [0, -0.3], "волинська": [0, -0.1], "одеська": [0.4, -0.4]};

function project(point) {
    const lon = point[0], lat = point[1];
    if (!Number.isFinite(lon) || !Number.isFinite(lat) || Math.abs(lon) > 180 || Math.abs(lat) >= 85)
        throw new Error("Invalid map coordinate");
    return [lon, -Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)) * 180 / Math.PI];
}

function prepareGeometry(collection) {
    if (!collection || collection.type !== "FeatureCollection" || !Array.isArray(collection.features) || !collection.features.length)
        throw new Error("Invalid map boundaries");
    const bounds = [Infinity, Infinity, -Infinity, -Infinity];
    const keys = {}, regions = [];
    for (const feature of collection.features) {
        const props = feature.properties || {};
        if (typeof props.key !== "string" || !props.key || keys["@" + props.key])
            throw new Error("Missing or duplicate map key");
        keys["@" + props.key] = true;
        const geometry = feature.geometry;
        if (!geometry || !["Polygon", "MultiPolygon"].includes(geometry.type))
            throw new Error("Unsupported map geometry");
        const raw = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
        if (!Array.isArray(raw) || !raw.length) throw new Error("Empty map geometry");
        let labelPoint = null, largestArea = -1;
        const polygons = raw.map(function(polygon) {
            if (!Array.isArray(polygon) || !polygon.length) throw new Error("Empty polygon");
            return polygon.map(function(ring, index) {
                if (!Array.isArray(ring) || ring.length < 4) throw new Error("Invalid polygon ring");
                const points = ring.map(function(p) {
                    const xy = project(p);
                    bounds[0] = Math.min(bounds[0], xy[0]); bounds[1] = Math.min(bounds[1], xy[1]);
                    bounds[2] = Math.max(bounds[2], xy[0]); bounds[3] = Math.max(bounds[3], xy[1]);
                    return xy;
                });
                if (index === 0) {
                    let area = 0, cx = 0, cy = 0;
                    for (let i = 0; i < points.length - 1; ++i) {
                        const a = points[i], b = points[i + 1];
                        const cross = a[0] * b[1] - b[0] * a[1];
                        area += cross; cx += (a[0] + b[0]) * cross; cy += (a[1] + b[1]) * cross;
                    }
                    if (Math.abs(area) > largestArea && Math.abs(area) > 1e-10) {
                        largestArea = Math.abs(area);
                        labelPoint = [cx / (3 * area), cy / (3 * area)];
                    }
                }
                return points;
            });
        });
        if (!labelPoint) throw new Error("Degenerate map geometry");
        if (Object.prototype.hasOwnProperty.call(LABEL_OFFSETS, props.key))
            labelPoint = [labelPoint[0] + LABEL_OFFSETS[props.key][0], labelPoint[1] + LABEL_OFFSETS[props.key][1]];
        const label = (props.region || props.name || props.rayon || props.key)
            .replace(" область", "").replace("Автономна Республіка Крим", "Крим");
        regions.push({key: props.key, label: label, polygons: polygons, center: labelPoint});
    }
    if (bounds[2] <= bounds[0] || bounds[3] <= bounds[1]) throw new Error("Empty map extent");
    return {regions: regions, keys: keys, bounds: bounds};
}

// Parliament renamed these raions in 2024. NEPTUN can send the new key of a raion while its
// boundary files still have the old key.
const RENAMED_RAIONS = {"шептицький": "червоноградський", "самарівський": "новомосковський",
                        "берестинський": "красноградський", "сіверськодонецький": "сєвєродонецький"};

function regionKey(kind, geometry, key) {
    if (geometry.keys["@" + key]) return "@" + key;
    if (kind === "raions" && Object.prototype.hasOwnProperty.call(RENAMED_RAIONS, key)
        && geometry.keys["@" + RENAMED_RAIONS[key]]) return "@" + RENAMED_RAIONS[key];
    throw new Error(`Alert region missing from map boundaries: ${kind} "${key.slice(0, 60)}"`);
}

function parseSnapshot(payload, oblasts, raions) {
    if (!payload || !Array.isArray(payload.raions) || !Array.isArray(payload.oblasts))
        throw new Error("Invalid alert response");
    const result = {raions: {}, oblasts: {}, count: 0};
    for (const kind of ["raions", "oblasts"]) {
        const geometry = kind === "raions" ? raions : oblasts;
        for (const entry of payload[kind]) {
            if (!entry || typeof entry.key !== "string") throw new Error("Invalid alert region");
            const level = entry.level === undefined ? "red" : entry.level;
            if (level !== "red" && level !== "yellow") throw new Error("Unknown alert level");
            const key = regionKey(kind, geometry, entry.key);
            if (!result[kind][key]) ++result.count;
            if (result[kind][key] !== "red") result[kind][key] = level;
        }
    }
    return result;
}

function isStale(lastSuccess, now, failed) {
    return failed || lastSuccess <= 0 || now - lastSuccess >= 90000;
}

function parseThreats(payload) {
    if (!payload || !Array.isArray(payload.threats)) throw new Error("Invalid threat response");
    const labels = {uav: "БпЛА", fpv: "FPV", recon: "Розвідка", missile: "Ракета",
                    ballistic: "Балістика", kab: "КАБ", mig31k: "МіГ-31К", unknown: "Невідома"};
    const result = {points: [], areas: [], count: 0}, seen = {};
    for (const entry of payload.threats) {
        if (!entry || typeof entry.id !== "string" || !entry.id || seen["@" + entry.id]
            || typeof entry.type !== "string" || !["active", "stale", "resolved"].includes(entry.status))
            throw new Error("Invalid threat identity or status");
        seen["@" + entry.id] = true;
        if (entry.status !== "active") continue;
        for (const flag of ["advisory", "areaOnly"]) {
            if (entry[flag] !== undefined && typeof entry[flag] !== "boolean")
                throw new Error("Invalid threat flag");
        }
        const areaOnly = entry.areaOnly === true;
        if (areaOnly && (typeof entry.region !== "string" || !entry.region.trim()))
            throw new Error("Area-only threat has no region");
        const type = Object.prototype.hasOwnProperty.call(labels, entry.type) ? entry.type : "unknown";
        const threat = {
            id: entry.id, type: type, label: labels[type],
            point: areaOnly ? null : project([entry.lon, entry.lat]),
            region: areaOnly ? entry.region : "",
            advisory: entry.advisory === true,
            approximate: entry.positionQuality === "approx",
            // A provider-estimated course is not a measured direction.
            heading: !areaOnly && entry.presumptiveCourse !== true && Number.isFinite(entry.heading)
                     ? ((entry.heading % 360) + 360) % 360 : null,
            count: Number.isInteger(entry.count) && entry.count > 0 ? entry.count : 0
        };
        result[areaOnly ? "areas" : "points"].push(threat);
        ++result.count;
    }
    return result;
}
