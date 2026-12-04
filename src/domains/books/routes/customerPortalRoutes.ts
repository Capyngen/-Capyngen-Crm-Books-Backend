import express, { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { getSecurePortalLink, getStatementOfAccount, getOpenInvoices } from '../../billing/controllers/customerPortalController';
import { verifyCapyngenToken, getJwtSecret } from '../../../core/middlewares/hrmsAuth';

const router = express.Router();

const verifyPortalOrUserToken = async (req: Request, res: Response, next: NextFunction) => {
  const portalToken = (req.query.token as string) || (req.headers['x-portal-token'] as string);
  if (portalToken) {
    try {
      const decoded = jwt.verify(portalToken, getJwtSecret()) as any;
      if (decoded?.scope !== 'customer_portal' || decoded?.customerId !== req.params.customerId) {
        return res.status(403).json({ success: false, message: 'Invalid portal access scope' });
      }
      (req as any).portalOrgId = decoded.orgId;
      return next();
    } catch {
      return res.status(401).json({ success: false, message: 'Invalid or expired customer portal token' });
    }
  }
  return verifyCapyngenToken(req, res, next);
};

router.get('/:customerId/secure-link', verifyCapyngenToken, getSecurePortalLink);
router.get('/:customerId/statement', verifyPortalOrUserToken, getStatementOfAccount);
router.get('/:customerId/invoices', verifyPortalOrUserToken, getOpenInvoices);

export default router;
