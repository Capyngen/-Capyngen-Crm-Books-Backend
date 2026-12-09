"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const customerPortalController_1 = require("../../billing/controllers/customerPortalController");
const hrmsAuth_1 = require("../../../core/middlewares/hrmsAuth");
const router = express_1.default.Router();
const verifyPortalOrUserToken = async (req, res, next) => {
    const portalToken = req.query.token || req.headers['x-portal-token'];
    if (portalToken) {
        try {
            const decoded = jsonwebtoken_1.default.verify(portalToken, (0, hrmsAuth_1.getJwtSecret)());
            if (decoded?.scope !== 'customer_portal' || decoded?.customerId !== req.params.customerId) {
                return res.status(403).json({ success: false, message: 'Invalid portal access scope' });
            }
            req.portalOrgId = decoded.orgId;
            return next();
        }
        catch {
            return res.status(401).json({ success: false, message: 'Invalid or expired customer portal token' });
        }
    }
    return (0, hrmsAuth_1.verifyCapyngenToken)(req, res, next);
};
router.get('/:customerId/secure-link', hrmsAuth_1.verifyCapyngenToken, customerPortalController_1.getSecurePortalLink);
router.get('/:customerId/statement', verifyPortalOrUserToken, customerPortalController_1.getStatementOfAccount);
router.get('/:customerId/invoices', verifyPortalOrUserToken, customerPortalController_1.getOpenInvoices);
exports.default = router;
