"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.config = void 0;
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
const region = process.env.FRONTEGG_REGION ?? "eu";
exports.config = {
    port: Number(process.env.PORT ?? 3000),
    fronteggBaseUrl: process.env.FRONTEGG_BASE_URL ?? "https://eu-dev.yonraz.sabich.dev",
    fronteggClientId: process.env.FRONTEGG_CLIENT_ID ?? "",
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
    engineToken: process.env.ENGINE_TOKEN ?? "",
};
