"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.config = void 0;
exports.assertEngineConfig = assertEngineConfig;
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
const region = process.env.FRONTEGG_REGION ?? "eu";
function verifyFronteggCredentialsExists() {
    if (!process.env.FRONTEGG_CLIENT_ID) {
        throw new Error("FRONTEGG_CLIENT_ID is required. Set it in .env.");
    }
    if (!process.env.FRONTEGG_CLIENT_SECRET) {
        throw new Error("FRONTEGG_CLIENT_SECRET is required. Set it in .env.");
    }
}
exports.config = {
    port: Number(process.env.PORT ?? 3000),
    fronteggBaseUrl: process.env.FRONTEGG_BASE_URL ?? "https://eu-dev.yonraz.sabich.dev",
    fronteggClientId: process.env.FRONTEGG_CLIENT_ID ?? "",
    fronteggClientSecret: process.env.FRONTEGG_CLIENT_SECRET ?? "",
    fronteggM2mClientId: process.env.FRONTEGG_CLIENT_CREDENTIALS_OAUTH_CLIENT_ID ?? "",
    fronteggM2mSecret: process.env.FRONTEGG_CLIENT_CREDENTIALS_OAUTH_SECRET ?? "",
    entitlementsApiBase: process.env.FRONTEGG_ENTITLEMENTS_API_BASE ??
        (region === "us"
            ? "https://api.us.frontegg.com/entitlements"
            : region === "ca"
                ? "https://api.ca.frontegg.com/entitlements"
                : region === "au"
                    ? "https://api.au.frontegg.com/entitlements"
                    : "https://api.frontegg.com/entitlements"),
    engineEndpoint: process.env.ENGINE_ENDPOINT ?? "localhost:50051",
    engineToken: process.env.ENGINE_TOKEN ??
        process.env.SPICEDB_GRPC_PRESHARED_KEY ??
        "spicedb",
};
function assertEngineConfig() {
    if (!exports.config.engineToken) {
        throw new Error("ENGINE_TOKEN (SpiceDB gRPC preshared key) is required. Set it in .env to match SPICEDB_GRPC_PRESHARED_KEY in docker-compose.");
    }
}
