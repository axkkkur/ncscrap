import express from 'express';
import { getTracxnCompanyInfo } from '../controllers/companyController';
import validateCompanyDomain from '../middleware/validateCompanyDomain';

const router = express.Router();

router.post('/tracxn', validateCompanyDomain, getTracxnCompanyInfo);

export default router;

