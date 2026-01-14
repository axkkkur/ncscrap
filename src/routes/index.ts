import express from "express";
import socials from "./socialsRouter";
import domains from "./domainsRouter";
import webhookData from "./webhookDataRoutes";
import company from "./companyRouter";
import fiber from "./fiberRouter";

const router = express.Router();

router.use("/socials", socials);
router.use("/domains", domains);
router.use("/webhook-data", webhookData);
router.use("/company", company);
router.use("/fiber", fiber); 

export default router;
