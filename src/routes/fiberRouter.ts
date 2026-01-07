import express from "express";
import { searchCompanies, companySearch } from "../controllers/fiberController";

const router = express.Router();

router.post("/search", searchCompanies);
router.post("/company-search", companySearch);

export default router;


