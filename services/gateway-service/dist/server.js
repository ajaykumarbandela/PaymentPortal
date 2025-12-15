"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const helmet_1 = __importDefault(require("helmet"));
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const http_proxy_middleware_1 = require("http-proxy-middleware");
const dotenv_1 = __importDefault(require("dotenv"));
const shared_1 = require("@extrahand/shared");
dotenv_1.default.config();
const app = (0, express_1.default)();
const PORT = process.env.PORT || 5000;
app.use((0, helmet_1.default)());
app.use((0, cors_1.default)({
    origin: process.env.CORS_ORIGIN || 'http://localhost:3002',
    credentials: true,
}));
const limiter = (0, express_rate_limit_1.default)({
    windowMs: 15 * 60 * 1000,
    max: 100,
});
app.use(limiter);
app.use(express_1.default.json());
app.use(express_1.default.urlencoded({ extended: true }));
app.get('/health', (req, res) => {
    res.json({
        status: 'healthy',
        service: 'api-gateway',
        timestamp: new Date().toISOString(),
    });
});
app.use('/api/auth', (0, http_proxy_middleware_1.createProxyMiddleware)({
    target: 'http://localhost:5001',
    changeOrigin: true,
    pathRewrite: {
        '^/api/auth': '/api/auth',
    },
}));
app.use('/api/payments', (0, http_proxy_middleware_1.createProxyMiddleware)({
    target: 'http://localhost:5002',
    changeOrigin: true,
    pathRewrite: {
        '^/api/payments': '/api',
    },
}));
app.use('/api/refunds', (0, http_proxy_middleware_1.createProxyMiddleware)({
    target: 'http://localhost:5003',
    changeOrigin: true,
    pathRewrite: {
        '^/api/refunds': '/api',
    },
}));
app.use('/api/settlements', (0, http_proxy_middleware_1.createProxyMiddleware)({
    target: 'http://localhost:5004',
    changeOrigin: true,
    pathRewrite: {
        '^/api/settlements': '/api',
    },
}));
app.use('/api/payouts', (0, http_proxy_middleware_1.createProxyMiddleware)({
    target: 'http://localhost:5005',
    changeOrigin: true,
    pathRewrite: {
        '^/api/payouts': '/api',
    },
}));
app.use('/api/webhooks', (0, http_proxy_middleware_1.createProxyMiddleware)({
    target: 'http://localhost:5006',
    changeOrigin: true,
    pathRewrite: {
        '^/api/webhooks': '/api',
    },
}));
app.use('/api/reports', (0, http_proxy_middleware_1.createProxyMiddleware)({
    target: 'http://localhost:5007',
    changeOrigin: true,
    pathRewrite: {
        '^/api/reports': '/api',
    },
}));
app.use('/api/disputes', (0, http_proxy_middleware_1.createProxyMiddleware)({
    target: 'http://localhost:5009',
    changeOrigin: true,
    pathRewrite: {
        '^/api/disputes': '/api',
    },
}));
app.use('/api/apikeys', (0, http_proxy_middleware_1.createProxyMiddleware)({
    target: 'http://localhost:5010',
    changeOrigin: true,
    pathRewrite: {
        '^/api/apikeys': '/api',
    },
}));
app.use('*', (req, res) => {
    res.status(404).json({
        error: 'API endpoint not found',
        path: req.originalUrl,
    });
});
app.use((err, req, res, next) => {
    shared_1.logger.error('Gateway error:', err);
    res.status(500).json({
        error: 'Internal server error',
        message: err.message || 'Something went wrong',
    });
});
app.listen(PORT, () => {
    shared_1.logger.info(`API Gateway listening on port ${PORT}`);
    shared_1.logger.info('Proxy routes configured:');
    shared_1.logger.info('- /api/auth -> http://localhost:5001');
    shared_1.logger.info('- /api/payments -> http://localhost:5002');
    shared_1.logger.info('- /api/refunds -> http://localhost:5003');
    shared_1.logger.info('- /api/settlements -> http://localhost:5004');
    shared_1.logger.info('- /api/payouts -> http://localhost:5005');
    shared_1.logger.info('- /api/webhooks -> http://localhost:5006');
    shared_1.logger.info('- /api/reports -> http://localhost:5007');
    shared_1.logger.info('- /api/disputes -> http://localhost:5009');
    shared_1.logger.info('- /api/apikeys -> http://localhost:5010');
});
exports.default = app;
//# sourceMappingURL=server.js.map