// components/MapComponent.js
import { Component } from '../core/component.js';

class MapComponent extends Component {
    constructor() {
        super();
        this.map = null;
        this.tileLayer = null;
        this.project = 'EPSG:4326';
        this.initAttempts = 0;


        this.defaultCenter = [60.72520, 35.05360]; // [широта, долгота] для API 2.1
        this.defaultZoom = 5;

        // Ограничения зума:
        // minZoom = 4, чтобы мир не повторялся по горизонтали
        // maxZoom = 9, т.к. тайловый сервер выше 9 не отдаёт
        this.minZoom = 3;
        this.maxZoom = 13;
    }

    render() {
        const container = this.createElement('div', {
            className: 'map-container',
            style: {
                width: '100%',
                height: 'calc(90vh - 150px)', // подберите вычитаемое под шапку/панели
                backgroundColor: '#e9ecef',
                position: 'relative',
                display: 'block',
                overflow: 'hidden'
            }
        });

        const mapDiv = this.createElement('div', {
            id: 'map',
            style: {
                width: '100%',
                height: '100%',
                display: 'block'
            }
        });

        container.appendChild(mapDiv);
        this.element = container;

        console.log('MapComponent rendered');
        return container;
    }

    mount() {
        console.log('MapComponent mounting...');

        // Проверяем наличие Яндекс Карт 2.1
        if (typeof ymaps === 'undefined') {
            console.error('Yandex Maps 2.1 not loaded, waiting...');
            if (this.initAttempts < 10) {
                this.initAttempts++;
                setTimeout(() => this.mount(), 500);
            } else {
                this.showError('Яндекс Карты не загрузились');
            }
            return;
        }

        console.log('Yandex Maps 2.1 is available');

        // Ожидаем готовности API
        ymaps.ready(() => {
            this.initMap();
        });
    }

    initMap() {
        console.log('Initializing Yandex map 2.1...');

        const mapElement = document.getElementById('map');
        if (!mapElement) {
            console.error('Map element not found!');
            this.showError('Элемент map не найден');
            return;
        }

        // Проверяем размеры
        const rect = mapElement.getBoundingClientRect();
        console.log('Map dimensions:', rect.width, 'x', rect.height);

        if (rect.width === 0 || rect.height === 0) {
            console.warn('Map has zero size, retrying...');
            setTimeout(() => this.initMap(), 200);
            return;
        }

        try {
            // 1. Создаём карту.
            // Не отключаем стандартный слой схемы, чтобы:
            // - был логотип и copyright Яндекса;
            // - под областями без ваших тайлов была нормальная подложка.
            this.map = new ymaps.Map('map', {
                center: this.defaultCenter, // [широта, долгота]
                zoom: this.defaultZoom,
                controls: ['zoomControl', 'fullscreenControl']
            }, {
                minZoom: this.minZoom,
                maxZoom: this.maxZoom
                // При необходимости можно ограничить область:
                // restrictMapArea: [
                //     [48.0, 28.0],
                //     [62.0, 120.0]
                // ]
            });

            // 2. Создаём пользовательский слой тайлов поверх базового.
            // В API 2.1 слой создаётся через new ymaps.Layer(...),
            // а не через extend().
            this.tileLayer = new ymaps.Layer(
                function (tileNumber, tileZoom) {
                    const x = tileNumber[0];
                    const y = tileNumber[1];
                    const z = tileZoom;
                    return `http://185.192.247.60:8666/yandex_tiles/${z}/${x}/${y}?layer=map`;
                },
                {
                    projection: ymaps.projection.sphericalMercator,
                    tileSize: [256, 256]
                }
            );

            // Поднимаем слой выше базового, чтобы ваши тайлы были видны
            this.tileLayer.options.set('zIndex', 100);
            this.map.layers.add(this.tileLayer);

            // 3. Оставляем только логотип Яндекса в правом нижнем углу.
            this.keepOnlyYandexLogo();

            // 4. Обновляем размер карты после отрисовки контейнера
            setTimeout(() => {
                if (this.map) {
                    this.map.container.fitToViewport();
                    console.log('Map container fitted to viewport');
                }
            }, 100);

            console.log('Yandex Map 2.1 created successfully');

        } catch (error) {
            console.error('Error creating map:', error);
            this.showError(`Ошибка: ${error.message}`);
        }
    }

    // Скрываем текстовую часть копирайта, оставляя только логотип
    keepOnlyYandexLogo() {
        const styleId = 'yandex-logo-only-style';
        if (document.getElementById(styleId)) return;

        const style = document.createElement('style');
        style.id = styleId;
        style.textContent = `
            .ymaps-2-1-79-copyright__content-cell,
            .ymaps-2-1-79-copyright__agreement,
            .ymaps-2-1-79-copyright__scale {
                display: none !important;
            }
            .ymaps-2-1-79-copyright__logo-cell {
                display: block !important;
            }
        `;
        document.head.appendChild(style);
    }

    drawRectangle(latLN, lonLN, latPV, lonPV, color = '#ff0000') {
        if (!this.map || typeof ymaps === 'undefined') {
            console.warn('Cannot draw rectangle: map not ready');
            return null;
        }

        try {
            // В API 2.1 координаты передаются как [широта, долгота]
            const coords = [
                [Number(latLN), Number(lonPV)],
                [Number(latPV), Number(lonPV)],
                [Number(latPV), Number(lonLN)],
                [Number(latLN), Number(lonLN)],
                [Number(latLN), Number(lonPV)]
            ];

            const polygon = new ymaps.Polygon([coords], {
                hintContent: 'Прямоугольник'
            }, {
                strokeColor: color,
                strokeWidth: 2,
                fillColor: this.hexToRgba(color, 0.3)
            });

            this.map.geoObjects.add(polygon);
            console.log('Rectangle drawn');

            return polygon;
        } catch (error) {
            console.error('Error drawing rectangle:', error);
            return null;
        }
    }

    addPoint(lon, lat, color = '#ff0000') {
        if (!this.map || typeof ymaps === 'undefined') {
            console.warn('Cannot add point: map not ready');
            return null;
        }

        try {
            // В API 2.1 координаты передаются как [широта, долгота]
            const placemark = new ymaps.Placemark([Number(lat), Number(lon)], {
                hintContent: `Точка [${lon}, ${lat}]`
            }, {
                preset: 'islands#circleIcon',
                iconColor: color
            });

            this.map.geoObjects.add(placemark);
            console.log(`Point added at [${lon}, ${lat}]`);

            return placemark;
        } catch (error) {
            console.error('Error adding point:', error);
            return null;
        }
    }

    clearAll() {
        if (!this.map) return;
        this.map.geoObjects.removeAll();
        console.log('All drawings cleared');
    }

    hexToRgba(hex, alpha) {
        if (hex.startsWith('rgba')) return hex;
        if (hex.startsWith('rgb')) {
            return hex.replace('rgb', 'rgba').replace(')', `, ${alpha})`);
        }

        const r = parseInt(hex.slice(1, 3), 16);
        const g = parseInt(hex.slice(3, 5), 16);
        const b = parseInt(hex.slice(5, 7), 16);
        return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }

    showError(message) {
        console.error('Map error:', message);
        if (this.element) {
            const errorDiv = document.createElement('div');
            errorDiv.style.cssText = `
                position: absolute;
                top: 10px;
                left: 10px;
                right: 10px;
                background-color: #f8d7da;
                color: #721c24;
                border-radius: 4px;
                padding: 15px;
                text-align: center;
                font-family: sans-serif;
                z-index: 1000;
                font-size: 14px;
            `;
            errorDiv.innerHTML = `
                <strong>Ошибка карты</strong><br>
                ${message}<br>
                <small style="font-size: 12px; margin-top: 5px; display: block;">
                    Проверьте доступность сервера
                </small>
            `;

            const existingError = this.element.querySelector('.map-error');
            if (existingError) {
                existingError.remove();
            }
            errorDiv.className = 'map-error';
            this.element.style.position = 'relative';
            this.element.appendChild(errorDiv);
        }
    }

    unmount() {
        console.log('MapComponent unmounting...');
        if (this.map) {
            this.map.destroy();
            this.map = null;
            this.tileLayer = null;
        }
    }
}

export default MapComponent;