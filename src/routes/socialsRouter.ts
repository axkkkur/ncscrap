import express from "express";
import { getLeadSocials, getWebsiteSocials, getGeminiSocials, getMicroserviceSocials, getComprehensiveSocials } from "../controllers/socialsController";
import { webhookHandler } from "../controllers/webhookController";
import validateSocialQuery from "../middleware/validateSocialQuery";
import validateWebsiteUrl from "../middleware/validateWebsiteUrl";
import validateCompanyName from "../middleware/validateCompanyName";
import validateUrlsList from "../middleware/validateUrlsList";
import validateWebhookUrl from "../middleware/validateWebhookUrl";
import asyncHandler from "../helpers/asyncHandler";

const router = express.Router();

router.post("/", validateSocialQuery, getLeadSocials);
router.post("/website", validateWebsiteUrl, getWebsiteSocials);
router.post("/AI", validateCompanyName, getGeminiSocials);
router.post("/microservice", validateCompanyName, getMicroserviceSocials);
router.post("/comprehensive", validateUrlsList, getComprehensiveSocials);
router.post("/webhook", validateWebhookUrl, asyncHandler(webhookHandler));

export default router;
