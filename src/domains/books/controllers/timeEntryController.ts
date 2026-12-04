import { Request, Response } from 'express';
import TimeEntry from '../models/TimeEntry';
import { buildTenantFilter, resolveStrictOrgId, scopedIdFilter } from '../../../core/utils/tenantFilter';

export const getTimeEntries = async (req: Request, res: Response) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
    const filter = buildTenantFilter(orgId);

    const entries = await TimeEntry.find(filter)
      .populate('project', 'projectName projectCode customer')
      .populate('projectId', 'projectName projectCode customer')
      .sort({ date: -1, createdAt: -1 });

    const enriched = entries.map((e: any) => {
      const obj = e.toObject ? e.toObject() : e;
      obj.timeSpent = obj.timeSpent || (obj.hours ? `${obj.hours} hrs` : '0h');
      obj.task = obj.task || 'General Development & Diagnostics';
      if (obj.project && typeof obj.project === 'object') {
        obj.projectName = obj.project.projectName;
      }
      return obj;
    });

    res.json(enriched);
  } catch (error) {
    res.status(500).json({ message: 'Server Error' });
  }
};

export const getTimeEntryById = async (req: Request, res: Response) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
    const entry = await TimeEntry.findOne(scopedIdFilter(String(req.params.id), orgId))
      .populate('project', 'projectName projectCode customer')
      .populate('projectId', 'projectName projectCode customer');
    if (!entry) return res.status(404).json({ message: 'Time Entry not found' });
    const obj: any = entry.toObject ? entry.toObject() : entry;
    obj.timeSpent = obj.timeSpent || (obj.hours ? `${obj.hours} hrs` : '0h');
    obj.task = obj.task || 'General Development & Diagnostics';
    if (obj.project && typeof obj.project === 'object') {
      obj.projectName = obj.project.projectName;
    }
    res.json(obj);
  } catch (error) {
    res.status(500).json({ message: 'Server Error' });
  }
};

export const createTimeEntry = async (req: Request, res: Response) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
    const entry = new TimeEntry({
      ...req.body,
      companyId: orgId,
      orgId
    });
    const savedEntry = await entry.save();
    res.status(201).json(savedEntry);
  } catch (error: any) {
    res.status(400).json({ message: error.message || 'Bad Request' });
  }
};

export const updateTimeEntry = async (req: Request, res: Response) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
    const updatedEntry = await TimeEntry.findOneAndUpdate(
      scopedIdFilter(String(req.params.id), orgId),
      { ...req.body, orgId, companyId: orgId },
      { new: true }
    );
    if (!updatedEntry) return res.status(404).json({ message: 'Time Entry not found' });
    res.json(updatedEntry);
  } catch (error: any) {
    res.status(400).json({ message: error.message || 'Bad Request' });
  }
};

export const deleteTimeEntry = async (req: Request, res: Response) => {
  try {
    const orgId = resolveStrictOrgId(req);
    if (!orgId) return res.status(401).json({ success: false, message: 'Unauthorized: Missing organization context' });
    const deletedEntry = await TimeEntry.findOneAndDelete(scopedIdFilter(String(req.params.id), orgId));
    if (!deletedEntry) return res.status(404).json({ message: 'Time Entry not found' });
    res.json({ message: 'Time Entry deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Server Error' });
  }
};
