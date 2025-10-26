// npm install express cors puppeteer
const express = require('express');
const cors = require('cors');
const puppeteer = require('puppeteer');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());

// Хранилище HTML страниц с ключами
let htmlPages = {};

// Функция для создания HTML страницы
function createHtmlPage(yandexApiKey) {
    return `<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>Расчет маршрутов</title>
    <script src="https://api-maps.yandex.ru/2.1/?apikey=${yandexApiKey}&lang=ru_RU" type="text/javascript"></script>
</head>
<body>
    <div id="map" style="width: 100%; height: 500px;"></div>
    <div id="results"></div>

    <script type="text/javascript">
        let map;
        let pointsData = [];
        let results = [];

        ymaps.ready(init);

        function init() {
            map = new ymaps.Map('map', {
                center: [47.221532, 39.704423],
                zoom: 11
            });
        }

        function calculateRoute(pointA, pointB) {
            return new Promise((resolve, reject) => {
                const multiRoute = new ymaps.multiRouter.MultiRoute({
                    referencePoints: [pointA, pointB],
                    params: {
                        routingMode: 'auto',
                        avoidTrafficJams: true
                    }
                }, {
                    boundsAutoApply: false,
                    wayPointVisible: false
                });

                const timeout = setTimeout(() => {
                    reject('Таймаут при построении маршрута');
                }, 15000);

                multiRoute.model.events.add('requestsuccess', function() {
                    clearTimeout(timeout);
                    const activeRoute = multiRoute.getActiveRoute();

                    if (activeRoute) {
                        const distance = activeRoute.properties.get("distance");
                        const duration = activeRoute.properties.get("duration");
                        const durationInTraffic = activeRoute.properties.get("durationInTraffic");

                        resolve({
                            distance: distance ? distance.value : 0,
                            duration: duration ? duration.value : 0,
                            durationInTraffic: durationInTraffic ? durationInTraffic.value : 0
                        });
                    } else {
                        reject('Маршрут не найден');
                    }
                });

                multiRoute.model.events.add('requestfail', function() {
                    clearTimeout(timeout);
                    reject('Ошибка при построении маршрута');
                });
            });
        }

        window.calculateAllRoutes = async function(points) {
            pointsData = points;
            results = [];

            try {
                for (let i = 0; i < pointsData.length; i++) {
                    for (let j = 0; j < pointsData.length; j++) {
                        if (i === j) continue;

                        const pointA = [pointsData[i].lat, pointsData[i].lng];
                        const pointB = [pointsData[j].lat, pointsData[j].lng];

                        try {
                            const routeInfo = await calculateRoute(pointA, pointB);
                            results.push({
                                from: pointsData[i].id,
                                to: pointsData[j].id,
                                distance: Math.round(routeInfo.distance / 1000 * 100) / 100,
                                duration: Math.round(routeInfo.duration / 60),
                                durationInTraffic: Math.round(routeInfo.durationInTraffic / 60),
                                delay: Math.round((routeInfo.durationInTraffic - routeInfo.duration) / 60),
                                status: 'success'
                            });
                        } catch (e) {
                            results.push({
                                from: pointsData[i].id,
                                to: pointsData[j].id,
                                error: e,
                                status: 'error'
                            });
                        }

                        await new Promise(resolve => setTimeout(resolve, 1100));
                    }
                }

                return { success: true, routes: results };
            } catch (error) {
                return { success: false, error: error.message };
            }
        };
    </script>
</body>
</html>`;
}

// Endpoint для получения HTML страницы
app.get('/page/:id', (req, res) => {
    const { id } = req.params;
    if (htmlPages[id]) {
        res.send(htmlPages[id]);
    } else {
        res.status(404).send('Страница не найдена');
    }
});

app.get('/', (req, res) => {
    res.send('Node.js сервис работает. Используйте POST /calculate-routes');
});

app.post('/calculate-routes', async (req, res) => {
    const { points, yandexApiKey } = req.body;

    if (!yandexApiKey) {
        return res.status(400).json({
            success: false,
            error: 'Yandex API ключ не предоставлен'
        });
    }

    if (!points || !Array.isArray(points) || points.length < 2) {
        return res.status(400).json({
            error: 'Нужно минимум 2 точки. Формат: [{id, lat, lng}, ...]'
        });
    }

    let browser;
    try {
        const pageId = 'page_' + Date.now();
        const htmlPage = createHtmlPage(yandexApiKey);
        htmlPages[pageId] = htmlPage;

        browser = await puppeteer.launch({
            headless: 'new',
            args: [
                '--no-sandbox',
                '--disable-setuid-sandbox',
                '--disable-dev-shm-usage'
            ]
        });
        const page = await browser.newPage();

        page.setDefaultTimeout(1000000);
        page.setDefaultNavigationTimeout(1000000);

        // Загружаем страницу через HTTP
        await page.goto(`http://localhost:${PORT}/page/${pageId}`, { waitUntil: 'networkidle2' });

        // Ждем загрузки Yandex Maps
        await page.waitForFunction(() => {
            return window.ymaps && window.ymaps.ready;
        }, { timeout: 100000 });

        const result = await page.evaluate((pts) => {
            return window.calculateAllRoutes(pts);
        }, points);

        await browser.close();

        // Удаляем страницу после использования
        delete htmlPages[pageId];

        res.json(result);

    } catch (error) {
        if (browser) await browser.close();
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

app.get('/test', (req, res) => {
    res.json({ message: 'Node.js сервис работает' });
});

app.listen(PORT, () => {
    console.log(`✓ Node.js сервис запущен на http://localhost:${PORT}`);
    console.log(`\nEndpoint: POST http://localhost:${PORT}/calculate-routes`);
    console.log(`\nПример запроса:`);
    console.log(`{
  "points": [
    {"id": 1, "lat": 47.221532, "lng": 39.704423},
    {"id": 2, "lat": 47.228945, "lng": 39.718762}
  ],
  "yandexApiKey": "a13e03e8-b512-484b-82c4-df50c2e425bd"
}`);
});
