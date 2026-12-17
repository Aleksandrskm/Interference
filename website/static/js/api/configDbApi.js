// configDbApi.js
// Используем относительный путь к Flask приложению
const URL = window.location.origin; // http://localhost:5003 (или ваш домен)

const API_KEY = localStorage.getItem('cus_api_key') || ''; // опционально — для отладки

const headers = {
    'Content-Type': 'application/json'
};

if (API_KEY) {
    headers['api-key'] = API_KEY;
}

const configApi = {
    baseUrl: URL,
    headers
};

export default configApi;