"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const config_1 = require("./config");
const documents_1 = __importDefault(require("./controllers/documents/documents"));
const folders_1 = __importDefault(require("./controllers/folders/folders"));
const setup_1 = __importDefault(require("./controllers/setup/setup"));
const app = (0, express_1.default)();
app.use((0, cors_1.default)({
    origin: [
        "http://localhost:5174",
        "http://127.0.0.1:5174",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    credentials: true,
}));
app.use(express_1.default.json());
app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
});
app.use("/api", documents_1.default);
app.use("/api", folders_1.default);
app.use("/api", setup_1.default);
app.listen(config_1.config.port, () => {
    console.log(`ReBAC docs API http://localhost:${config_1.config.port}`);
});
