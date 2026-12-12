// The oblast labels must not overlap (p5ych0/gnome-air-raid-map#8 and #18).
import QtQuick
import QtTest
import "../package/contents/ui"
import "../package/contents/ui/MapData.js" as Data

Item {
    width: 200
    height: 100

    Canvas { id: canvas; anchors.fill: parent }
    TextMetrics { id: metrics; font.family: "sans-serif"; font.weight: 600 }
    AlertMap { id: map; width: 10; height: 10; source: AlertSource { autoRefresh: false } }

    TestCase {
        name: "LabelBoxes"
        when: windowShown

        // The label points (the centroid of the largest polygon) of the oblasts in the
        // NEPTUN oblasts.geojson of 2026-12-12, as [lon, lat, label], and the corners of
        // its map extent. The repository does not contain the NEPTUN boundaries, so each
        // oblast here is a small square around its label point. AlertMap.qml draws no
        // label for м. Київ and Севастополь.
        readonly property var points: ({
            "автономна республіка крим": [34.3486, 45.3120, "Крим"],
            "вінницька": [28.6842, 48.9263, "Вінницька"],
            "волинська": [24.8701, 51.1962, "Волинська"],
            "дніпропетровська": [34.8463, 48.3058, "Дніпропетровська"],
            "донецька": [37.6737, 48.0556, "Донецька"],
            "житомирська": [28.4752, 50.6487, "Житомирська"],
            "закарпатська": [23.2736, 48.4062, "Закарпатська"],
            "запорізька": [35.7034, 47.2760, "Запорізька"],
            "івано-франківська": [24.6190, 48.7046, "Івано-Франківська"],
            "кіровоградська": [32.0834, 48.4753, "Кіровоградська"],
            "луганська": [39.0162, 48.9941, "Луганська"],
            "львівська": [23.9213, 49.7238, "Львівська"],
            "миколаївська": [31.7767, 47.4521, "Миколаївська"],
            "одеська": [29.8641, 46.7487, "Одеська"],
            "полтавська": [33.7767, 49.7377, "Полтавська"],
            "рівненська": [26.3933, 51.0477, "Рівненська"],
            "сумська": [34.1197, 51.1158, "Сумська"],
            "тернопільська": [25.6485, 49.4071, "Тернопільська"],
            "харківська": [36.5042, 49.6210, "Харківська"],
            "хмельницька": [26.9297, 49.5159, "Хмельницька"],
            "черкаська": [31.3551, 49.2641, "Черкаська"],
            "чернівецька": [25.9801, 48.2697, "Чернівецька"],
            "чернігівська": [32.0034, 51.3631, "Чернігівська"],
            "херсонська": [33.5614, 46.7041, "Херсонська"],
            "київська": [30.4574, 50.3118, "Київська"]
        })
        readonly property var corners: [[22.1372, 52.3738], [40.2272, 44.3877]]

        function regions() {
            const d = 0.001;
            return Data.prepareGeometry({type: "FeatureCollection", features: Object.keys(points).map(function(key) {
                const lon = points[key][0], lat = points[key][1];
                return {properties: {key: key, region: points[key][2]}, geometry: {type: "Polygon", coordinates:
                    [[[lon - d, lat - d], [lon + d, lat - d], [lon + d, lat + d], [lon - d, lat + d], [lon - d, lat - d]]]}};
            })}).regions;
        }

        // The ink box of each label as AlertMap.qml draws it: the same font, the label
        // centered on its point, and half of the 3 px outline. Half the line width is the
        // reach of the outline only with round joins (test_labelOutlineHasRoundJoins). The labels have one font,
        // so the vertical offset of the baseline from the point is the same for each
        // label, and the boxes leave it out.
        function labelBoxes(list, width, height) {
            const b = Data.project(corners[0]).concat(Data.project(corners[1]));
            // The transform of AlertMap.qml (onPaint).
            const padding = Math.max(24, Math.min(width, height) * 0.055);
            const scale = Math.min(Math.max(1, width - padding * 2) / (b[2] - b[0]),
                                   Math.max(1, height - padding * 2 - 100) / (b[3] - b[1]));
            const ox = (width - scale * (b[2] - b[0])) / 2;
            const oy = 65 + (height - 100 - scale * (b[3] - b[1])) / 2;
            const fontSize = Math.max(9, Math.min(17, width / 100));
            const ctx = canvas.getContext("2d");
            ctx.font = "600 " + fontSize + "px sans-serif";
            // Canvas drops the fraction of a pixel size.
            metrics.font.pixelSize = Math.floor(fontSize);
            return list.map(function(region) {
                const x = ox + (region.center[0] - b[0]) * scale;
                const y = oy + (region.center[1] - b[1]) * scale;
                metrics.text = region.label;
                const width = ctx.measureText(region.label).width;
                // The TextMetrics font must be the Canvas font.
                verify(Math.abs(width - metrics.advanceWidth) <= 1,
                       region.label + ": canvas " + width + ", metrics " + metrics.advanceWidth);
                const ink = metrics.tightBoundingRect;
                const left = x - width / 2;
                return {label: region.label, x0: left + ink.x - 1.5, x1: left + ink.x + ink.width + 1.5,
                        y0: y + ink.y - 1.5, y1: y + ink.y + ink.height + 1.5};
            });
        }

        function test_labelOutlineHasRoundJoins() {
            compare(map.labelOutlineJoin, "round");
        }

        function test_labelsDoNotOverlap_data() {
            return [
                {tag: "1280x720", width: 1280, height: 720},
                {tag: "1366x768", width: 1366, height: 768},
                {tag: "1920x1080", width: 1920, height: 1080},
                {tag: "2560x1080", width: 2560, height: 1080},
                {tag: "3840x2160", width: 3840, height: 2160},
                {tag: "1080x1920", width: 1080, height: 1920}
            ];
        }

        function test_labelsDoNotOverlap(row) {
            tryVerify(function() { return canvas.available; });
            const boxes = labelBoxes(regions(), row.width, row.height);
            const found = [];
            for (let i = 0; i < boxes.length; ++i) {
                for (let j = i + 1; j < boxes.length; ++j) {
                    const a = boxes[i], c = boxes[j];
                    if (a.x0 < c.x1 && c.x0 < a.x1 && a.y0 < c.y1 && c.y0 < a.y1)
                        found.push(a.label + " / " + c.label);
                }
            }
            compare(found.join(", "), "");
        }
    }
}
