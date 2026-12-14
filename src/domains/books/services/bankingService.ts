import { BankStatementLine } from '../models/BankStatementLine';
import { statementMatchSuggestions, reconcileStatementLine, unmatchStatementLine } from './BankReconciliationService';

/** All bank mutations require the authenticated organization and actor explicitly. */
export class BankingService {
  static async getSuggestedMatches(orgId: string, lineId: string) {
    const line = await BankStatementLine.findOne({ _id: lineId, orgId }).lean();
    if (!line) throw new Error('Statement line not found in this workspace');
    return statementMatchSuggestions(orgId, line);
  }
  static async matchTransaction(orgId: string, lineId: string, ledgerEntryId: string, actor: string) {
    return reconcileStatementLine(orgId, lineId, { ledgerEntryId }, actor);
  }
  static async unmatchTransaction(orgId: string, lineId: string, actor: string, reason: string) {
    return unmatchStatementLine(orgId, lineId, actor, reason);
  }
  static async categorizeTransaction(orgId: string, lineId: string, accountId: string, actor: string) {
    return reconcileStatementLine(orgId, lineId, { accountId }, actor);
  }
}
