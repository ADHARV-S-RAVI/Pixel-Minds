import { AdSettings } from '../components/Advertising';
import { RecipientPicker } from '../components/RecipientPicker';
import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Pagination } from '../components/Pagination';
import { paginateItems } from '../utils/pagination';
import {
  Search,
  FileText,
  Users as U,
  LayoutGrid,
  ClipboardList,
  ExternalLink,
  Upload,
  CheckCircle2,
  Clock,
  Megaphone,
  MessageSquare,
  Coins,
  Sliders,
  History,
  X,
  XCircle,
  AlertCircle,
  Bell,
  Send,
  Inbox,
  Trash2,
  ArrowLeft
} from '@/components/Icons';
import { SubmissionDetailModal } from '../components/SubmissionDetailModal';
import { ConfirmModal } from '../components/ConfirmModal';
import { safeRedirectUrl, safeUrl } from '../utils/text';
import { useApp } from '../store';
import { Btn, Card, Avatar, OppCard } from '../ui';
import { cats } from '../data';
import type {
  User as UserType,
  RewardConfig,
  AuditLog,
  Announcement,
  CommunityPost,
  OpportunityStatus,
  AdminSentNotification
} from '../types';
import { useAuth } from '../contexts/AuthContext';
import {
  getPendingSubmissions,
  getAllOpportunities,
  updateOpportunityAdmin,
  submitOpportunityAdmin,
  deleteOpportunityAdmin
} from '../services/opportunities';
import {
  uploadOpportunityImage,
  deleteStorageFile,
  validateOpportunityImageFile,
  parseOpportunityImages
} from '../services/storage';
import {
  formatTimestampToDateInput,
  parseDateInputToTimestamp,
  formatDateToDDMMYYYY,
  validateOpportunityDates
} from '../utils/dateUtils';
import {
  DEFAULT_REWARD_CONFIG,
  getRewardConfig,
  updateRewardConfig,
  adjustUserPixels,
  getAdminPixelTotals,
  getPixelTransactions,
  getAllUsersAdmin,
  toggleUserSuspension,
  getCommunityPosts,
  createAdminCommunityPost,
  deleteCommunityPost,
  createAnnouncement,
  getAnnouncements,
  deleteAnnouncement,
  getAuditLogs,
  recordAuditLog,
  sendAdminNotification,
  getAdminSentNotifications,
  deleteAdminNotification
} from '../services/admin';
import { uploadAnnouncementImage } from '../services/announcements';
import { getAllReports, resolveReport, dismissReport, deleteReportedItem, type ReportItem } from '../services/reports';

const FormField = ({ label, children, required = false }: any) => (
  <label className="block text-xs font-bold text-[#2D2A26]">
    {label} {required && <span className="text-[#C5A059]">*</span>}
    <div className="mt-1.5 font-normal">{children}</div>
  </label>
);


const inpStyle =
  'w-full rounded-xl border border-black/10 bg-white/80 px-3.5 py-2.5 text-xs outline-none focus:border-[#C5A059] focus:ring-1 focus:ring-[#C5A059]/30 text-[#16171D] placeholder:text-[#9E958C] shadow-xs transition';

// ==========================================
// ADMIN CONSOLE
// ==========================================
const adminTabs: [string, any][] = [
  ['Overview', LayoutGrid],
  ['Submissions', ClipboardList],
  ['Reports & Moderation', AlertCircle],
  ['Opportunities', FileText],
  ['Community Posts', MessageSquare],
  ['Announcements', Megaphone],
  ['Notifications', Bell],
  ['Users & Pixels', U],
  ['Pixel History', Coins],
  ['Reward Config', Sliders],
  ['Advertising', Megaphone],
  ['Audit Logs', History]
];

const AdminOpportunityForm = ({ opp, onBack }: any) => {
  const { user } = useAuth();
  const { say } = useApp();
  const [submitting, setSubmitting] = useState(false);
  const [preview, setPreview] = useState(false);

  const [title, setTitle] = useState(opp?.title || '');
  const [description, setDescription] = useState(opp?.description || '');
  const [organizer, setOrganizer] = useState(opp?.organizer || '');
  const [category, setCategory] = useState(opp?.category || cats[0]);
  const [deadline, setDeadline] = useState(opp?.deadline ? formatTimestampToDateInput(opp.deadline) : '');
  const [startDate, setStartDate] = useState(formatTimestampToDateInput(opp?.startDate));
  const [endDate, setEndDate] = useState(formatTimestampToDateInput(opp?.endDate));
  const [mode, setMode] = useState(opp?.mode || 'online');
  const [location, setLocation] = useState(opp?.location || '');
  const [eligibility, setEligibility] = useState(opp?.eligibility || '');
  const [skills, setSkills] = useState(opp?.skills?.join(', ') || '');
  const [prize, setPrize] = useState(opp?.prize || '');
  const [stipend, setStipend] = useState(opp?.stipend || '');
  const [teamSize, setTeamSize] = useState(opp?.teamSize || '');
  const [officialUrl, setOfficialUrl] = useState(opp?.officialUrl || '');
  const [imageUrl, setImageUrl] = useState(opp?.imageUrl || '');
  const [imageUrls, setImageUrls] = useState<string[]>(parseOpportunityImages(opp?.imageUrl));
  const [featured, setFeatured] = useState(opp?.featured || false);
  const [additionalInfo, setAdditionalInfo] = useState(opp?.additionalInfo || '');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const handleImagesUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    if (files.length === 0) return;

    if (imageUrls.length >= 3) {
      say('Maximum 3 images allowed per opportunity.');
      e.target.value = '';
      return;
    }

    if (imageUrls.length + files.length > 3) {
      say(`Maximum 3 images allowed. You can select ${3 - imageUrls.length} more.`);
      e.target.value = '';
      return;
    }

    for (const f of files) {
      const v = validateOpportunityImageFile(f);
      if (!v.valid) {
        say(v.error || 'Invalid file.');
        e.target.value = '';
        return;
      }
    }

    setUploadingImage(true);
    const uploadedBatch: string[] = [];
    try {
      for (const f of files) {
        const url = await uploadOpportunityImage(f, user?.id || (user as any)?.uid);
        uploadedBatch.push(url);
      }
      setImageUrls((prev) => {
        const updated = [...prev, ...uploadedBatch];
        if (!imageUrl && updated.length > 0) setImageUrl(updated[0]);
        return updated;
      });
      say('Images uploaded successfully');
    } catch (err: any) {
      for (const url of uploadedBatch) {
        await deleteStorageFile(url);
      }
      say(err.message || 'Image upload failed.');
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  };

  const handleRemoveImage = async (indexToRemove: number) => {
    const urlToRemove = imageUrls[indexToRemove];
    setImageUrls((prev) => {
      const updated = prev.filter((_, idx) => idx !== indexToRemove);
      setImageUrl(updated[0] || '');
      return updated;
    });
    if (urlToRemove) {
      await deleteStorageFile(urlToRemove);
      say('Image removed');
    }
  };

  const handleSave = async (status: OpportunityStatus) => {
    if (!title.trim() || !organizer.trim() || !officialUrl.trim() || !description.trim()) {
      say('Please fill in all required fields (Title, Organizer, Application Link, Description).');
      return;
    }

    const dateVal = validateOpportunityDates({ startDate, endDate, deadline });
    if (!dateVal.valid) {
      say(dateVal.error || 'Please provide valid dates.');
      return;
    }

    setSubmitting(true);
    const data = {
      title: title.trim(),
      description: description.trim(),
      organizer: organizer.trim(),
      category,
      deadline: deadline ? parseDateInputToTimestamp(deadline) : 0,
      startDate: startDate ? parseDateInputToTimestamp(startDate) : Date.now(),
      endDate: endDate ? parseDateInputToTimestamp(endDate) : (startDate ? parseDateInputToTimestamp(startDate) + 86400000 : Date.now() + 86400000),
      mode,
      location: location.trim(),
      eligibility: eligibility.trim(),
      skills: skills.split(',').map((s: string) => s.trim()).filter(Boolean),
      prize: prize.trim(),
      stipend: stipend.trim(),
      teamSize: teamSize.trim(),
      officialUrl: officialUrl.trim(),
      imageUrl: imageUrls.length > 0 ? imageUrls.join(',') : (imageUrl || ''),
      featured,
      additionalInfo: additionalInfo.trim(),
      status
    };

    try {
      if (opp?.id) {
        await updateOpportunityAdmin(opp.id, data);
        await recordAuditLog({
          adminId: user?.uid || 'admin',
          adminEmail: user?.email || 'admin@pixelminds.org',
          action: `Edited Opportunity (${title})`,
          targetType: 'opportunity',
          targetId: opp.id,
          previousValue: opp,
          newValue: data
        });
        say(`Opportunity updated and saved as ${status}`);
      } else {
        const created = await submitOpportunityAdmin(user?.uid || 'admin', data);
        await recordAuditLog({
          adminId: user?.uid || 'admin',
          adminEmail: user?.email || 'admin@pixelminds.org',
          action: `Published Opportunity (${title})`,
          targetType: 'opportunity',
          targetId: created.id,
          newValue: data
        });
        say(`Opportunity created and saved as ${status}`);
      }
      onBack();
    } catch {
      say('Error saving opportunity');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!opp?.id) return;
    try {
      await deleteOpportunityAdmin(opp.id);
      try {
        await recordAuditLog({
          adminId: user?.uid || 'admin',
          adminEmail: user?.email || 'admin@pixelminds.org',
          action: `Deleted Opportunity (${opp.title})`,
          targetType: 'opportunity',
          targetId: opp.id
        });
      } catch (logErr) {
        console.warn('Audit log write note:', logErr);
      }
      say('Opportunity deleted successfully');
      onBack();
    } catch (err: any) {
      console.error('Error deleting opportunity:', err);
      say(err?.message || 'Error deleting opportunity');
    }
  };

  const handleDuplicate = async () => {
    setSubmitting(true);
    const data = {
      title: title + ' (Copy)',
      description,
      organizer,
      category,
      deadline: deadline ? parseDateInputToTimestamp(deadline) : 0,
      startDate: startDate ? parseDateInputToTimestamp(startDate) : Date.now(),
      endDate: endDate ? parseDateInputToTimestamp(endDate) : Date.now() + 86400000,
      mode,
      location,
      eligibility,
      skills: skills.split(',').map((s: string) => s.trim()).filter(Boolean),
      prize,
      stipend,
      teamSize,
      officialUrl,
      imageUrl: imageUrls[0] || imageUrl || '',
      featured,
      additionalInfo,
      status: 'draft' as OpportunityStatus
    };
    try {
      const copy = await submitOpportunityAdmin(user?.uid || 'admin', data);
      await recordAuditLog({
        adminId: user?.uid || 'admin',
        adminEmail: user?.email || 'admin@pixelminds.org',
        action: `Duplicated Opportunity (${title})`,
        targetType: 'opportunity',
        targetId: copy.id
      });
      say('Duplicated as Draft successfully');
      onBack();
    } catch {
      say('Error duplicating opportunity');
    } finally {
      setSubmitting(false);
    }
  };

  if (preview) {
    const fakeOpp = {
      id: opp?.id || 'preview',
      title: title || 'Untitled',
      org: organizer || 'Organizer',
      cat: category,
      mode: mode.charAt(0).toUpperCase() + mode.slice(1),
      deadline: deadline ? new Date(deadline).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'Rolling',
      days: deadline ? Math.max(1, Math.ceil((new Date(deadline).getTime() - Date.now()) / 86400000)) : Infinity,
      prize: prize || 'Recognition',
      skills: skills.split(',').map((s: string) => s.trim()).filter(Boolean) || ['Tech'],
      description,
      officialUrl,
      imageUrl,
      views: opp?.views || 0,
      applyClicks: opp?.applyClicks || 0,
      featured,
      stipend,
      location,
      teamSize,
      eligibility,
      additionalInfo
    };

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold">Preview Opportunity</h2>
          <Btn v="outline" onClick={() => setPreview(false)} className="!text-xs">Exit Preview</Btn>
        </div>
        <div className="max-w-sm mx-auto">
          <OppCard o={fakeOpp} />
        </div>
        <div className="flex gap-2 justify-center mt-4">
           <Btn onClick={() => handleSave('published')} className="!text-xs">Publish Now</Btn>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-slate-100 pb-4 flex-wrap gap-4">
        <div className="flex items-center gap-4">
           <button onClick={onBack} className="text-slate-500 hover:text-slate-800 font-bold text-sm">← Back to List</button>
           <h2 className="text-xl font-extrabold text-slate-900">{opp ? 'Edit Opportunity' : 'Create Opportunity'}</h2>
        </div>
        <div className="flex gap-2 flex-wrap">
          {opp && (
            <>
               <Btn v="danger" onClick={() => setShowDeleteConfirm(true)} className="!text-xs !min-h-9">Delete</Btn>
               <Btn v="outline" onClick={handleDuplicate} className="!text-xs !min-h-9">Duplicate</Btn>
               {opp.status !== 'archived' && (
                 <Btn v="outline" onClick={() => handleSave('archived')} className="!text-xs !min-h-9">Archive</Btn>
               )}
               {opp.status !== 'expired' && (
                 <Btn v="outline" onClick={() => handleSave('expired')} className="!text-xs !min-h-9">Mark Expired</Btn>
               )}
            </>
          )}
          <Btn v="outline" onClick={() => setPreview(true)} className="!text-xs !min-h-9">Preview</Btn>
          <Btn v="outline" onClick={() => handleSave('draft')} disabled={submitting} className="!text-xs !min-h-9 text-amber-600 border-amber-200 bg-amber-50">Save Draft</Btn>
          <Btn onClick={() => handleSave('published')} disabled={submitting} className="!text-xs !min-h-9">Publish</Btn>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5 space-y-4">
          <h3 className="font-bold text-sm uppercase tracking-wider text-slate-500 border-b border-slate-100 pb-2">Basic Info</h3>
          <FormField label="Title"><input value={title} onChange={e=>setTitle(e.target.value)} className={inpStyle} /></FormField>
          <FormField label="Organizer / Company"><input value={organizer} onChange={e=>setOrganizer(e.target.value)} className={inpStyle} /></FormField>
          <FormField label="Category">
            <select value={category} onChange={e=>setCategory(e.target.value)} className={inpStyle}>
               {cats.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </FormField>
          <FormField label="Description"><textarea rows={4} value={description} onChange={e=>setDescription(e.target.value)} className={inpStyle} /></FormField>
          <FormField label="Official Website / Apply URL"><input type="url" value={officialUrl} onChange={e=>setOfficialUrl(e.target.value)} className={inpStyle} /></FormField>
          <FormField label="Banner / Cover Images (Max 3, up to 2 MB each)">
            {imageUrls.length < 3 && (
              <label className="flex flex-col items-center justify-center h-20 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50/60 p-2 text-center cursor-pointer hover:bg-slate-100/60 transition mt-1">
                <span className="text-[11px] font-semibold text-slate-700">
                  {uploadingImage ? 'Uploading image...' : `Add image (${imageUrls.length}/3) · JPEG, PNG, or WebP up to 2 MB`}
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  onChange={handleImagesUpload}
                  className="hidden"
                  disabled={uploadingImage}
                />
              </label>
            )}
            {imageUrls.length > 0 && (
              <div className="grid grid-cols-3 gap-2 mt-2">
                {imageUrls.map((url, idx) => (
                  <div key={url + idx} className="relative rounded-xl overflow-hidden border border-slate-200 aspect-video max-h-28 bg-slate-100 group">
                    <img src={url} alt={`Cover ${idx + 1}`} className="w-full h-full object-cover" />
                    <span className="absolute bottom-1 left-1 px-1.5 py-0.2 rounded bg-black/60 text-white text-[9px] font-bold">
                      {idx === 0 ? 'Primary' : `#${idx + 1}`}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveImage(idx)}
                      className="absolute top-1 right-1 p-1 rounded-full bg-black/60 text-white hover:bg-rose-600 transition"
                      title="Remove image"
                    >
                      <X size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </FormField>
          <label className="flex items-center gap-2 text-xs font-bold text-slate-700 mt-2 cursor-pointer">
             <input type="checkbox" checked={featured} onChange={e=>setFeatured(e.target.checked)} className="rounded text-sky-600 focus:ring-sky-500 w-4 h-4" />
             Feature this opportunity on Homepage
          </label>
        </Card>

        <Card className="p-5 space-y-4">
          <h3 className="font-bold text-sm uppercase tracking-wider text-slate-500 border-b border-slate-100 pb-2">Details & Dates</h3>
          <div className="grid grid-cols-2 gap-3">
             <FormField label="Mode">
               <select value={mode} onChange={e=>setMode(e.target.value)} className={inpStyle}>
                 <option value="online">Online</option><option value="offline">Offline</option><option value="hybrid">Hybrid</option>
               </select>
             </FormField>
             <FormField label="Location"><input value={location} onChange={e=>setLocation(e.target.value)} className={inpStyle} placeholder="e.g. Bengaluru / Global" /></FormField>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Start Date">
              <input
                type="date"
                value={startDate}
                min="1000-01-01"
                max="9999-12-31"
                onChange={e=>setStartDate(e.target.value)}
                className={inpStyle}
              />
              <div className="mt-1 flex items-center justify-between text-[10px]">
                <span className="text-slate-400">Format: DD/MM/YYYY</span>
                {startDate && formatDateToDDMMYYYY(startDate) && (
                  <span className="font-semibold text-slate-700">
                    Display: {formatDateToDDMMYYYY(startDate)}
                  </span>
                )}
              </div>
            </FormField>
            <FormField label="End Date">
              <input
                type="date"
                value={endDate}
                min={startDate || "1000-01-01"}
                max="9999-12-31"
                onChange={e=>setEndDate(e.target.value)}
                className={inpStyle}
              />
              <div className="mt-1 flex items-center justify-between text-[10px]">
                <span className="text-slate-400">Format: DD/MM/YYYY</span>
                {endDate && formatDateToDDMMYYYY(endDate) && (
                  <span className="font-semibold text-slate-700">
                    Display: {formatDateToDDMMYYYY(endDate)}
                  </span>
                )}
              </div>
            </FormField>
          </div>
          <FormField label="Deadline (blank for rolling applications)">
            <input
              type="date"
              value={deadline}
              min="1000-01-01"
              max={endDate || "9999-12-31"}
              onChange={e=>setDeadline(e.target.value)}
              className={inpStyle}
            />
            <div className="mt-1 flex items-center justify-between text-[10px]">
              <span className="text-slate-400">Format: DD/MM/YYYY</span>
              {deadline && formatDateToDDMMYYYY(deadline) && (
                <span className="font-semibold text-slate-700">
                  Display: {formatDateToDDMMYYYY(deadline)}
                </span>
              )}
            </div>
          </FormField>

          <div className="grid grid-cols-2 gap-3">
             <FormField label="Prize"><input value={prize} onChange={e=>setPrize(e.target.value)} className={inpStyle} placeholder="e.g. ₹1,00,000" /></FormField>
             <FormField label="Stipend"><input value={stipend} onChange={e=>setStipend(e.target.value)} className={inpStyle} placeholder="e.g. ₹40,000/mo" /></FormField>
          </div>

          <FormField label="Eligibility"><input value={eligibility} onChange={e=>setEligibility(e.target.value)} className={inpStyle} placeholder="e.g. 2026/2027 Graduates" /></FormField>
          <FormField label="Skills / Tags (comma separated)"><input value={skills} onChange={e=>setSkills(e.target.value)} className={inpStyle} placeholder="React, Node.js, AI" /></FormField>
          <FormField label="Team Size"><input value={teamSize} onChange={e=>setTeamSize(e.target.value)} className={inpStyle} placeholder="e.g. 1-4 members" /></FormField>
          <FormField label="Additional Information"><textarea rows={2} value={additionalInfo} onChange={e=>setAdditionalInfo(e.target.value)} className={inpStyle} placeholder="Any specific instructions, perks, or Discord links..." /></FormField>
        </Card>
      </div>

      <ConfirmModal
        isOpen={showDeleteConfirm}
        title="Delete Opportunity"
        message="Are you sure you want to permanently delete this opportunity? It will be removed from all searches and public listings."
        confirmLabel="Delete Opportunity"
        variant="danger"
        onConfirm={handleDelete}
        onCancel={() => setShowDeleteConfirm(false)}
      />
    </div>
  );
};

const AdminCMS = ({ allOppsList, loadData }: any) => {
  const { user } = useAuth();
  const [view, setView] = useState<'list' | 'create' | 'edit'>('list');
  const [editingOpp, setEditingOpp] = useState<any>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [sourceFilter, setSourceFilter] = useState('All');
  const [sortBy, setSortBy] = useState<'newest' | 'deadline' | 'views'>('newest');
  const [deleteOppTarget, setDeleteOppTarget] = useState<{ id: string; title: string } | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const PAGE_SIZE = 12;
  const { say } = useApp();

  useEffect(() => {
    setCurrentPage(1);
  }, [search, statusFilter, categoryFilter, sourceFilter, sortBy]);

  const filteredList = allOppsList
    .filter((o: any) => {
      if (statusFilter !== 'All' && o.status !== statusFilter) return false;
      if (categoryFilter !== 'All' && o.category !== categoryFilter) return false;
      if (sourceFilter !== 'All' && (o.source || 'user') !== sourceFilter) return false;
      if (search) {
        const q = search.toLowerCase();
        return (o.title?.toLowerCase().includes(q) || o.organizer?.toLowerCase().includes(q));
      }
      return true;
    })
    .sort((a: any, b: any) => {
      if (sortBy === 'deadline') return (a.deadline || 0) - (b.deadline || 0) || String(a.id).localeCompare(String(b.id));
      if (sortBy === 'views') return (b.views || 0) - (a.views || 0) || String(a.id).localeCompare(String(b.id));
      return (b.createdAt || 0) - (a.createdAt || 0) || String(a.id).localeCompare(String(b.id));
    });

  useEffect(() => {
    const pageCount = Math.max(1, Math.ceil(filteredList.length / PAGE_SIZE));
    setCurrentPage((page) => Math.min(page, pageCount));
  }, [filteredList.length]);

  if (view === 'create' || view === 'edit') {
    return <AdminOpportunityForm opp={editingOpp} onBack={() => { setView('list'); loadData(); }} />;
  }

  const handleUpdateStatus = async (id: string, status: string, title?: string) => {
    try {
      await updateOpportunityAdmin(id, { status: status as any });
      await recordAuditLog({
        adminId: user?.uid || 'admin',
        adminEmail: user?.email || 'admin@pixelminds.org',
        action: `Changed status to ${status}`,
        targetType: 'opportunity',
        targetId: id,
        reason: `Admin updated status of ${title || id}`
      });
      say(`Opportunity marked as ${status}`);
      loadData();
    } catch {
      say('Failed to update status');
    }
  };

  const handleToggleFeature = async (id: string, current: boolean, title: string) => {
    try {
      await updateOpportunityAdmin(id, { featured: !current });
      await recordAuditLog({
        adminId: user?.uid || 'admin',
        adminEmail: user?.email || 'admin@pixelminds.org',
        action: !current ? 'Featured opportunity' : 'Unfeatured opportunity',
        targetType: 'opportunity',
        targetId: id,
        reason: title
      });
      say(!current ? 'Opportunity featured on homepage' : 'Opportunity unfeatured');
      loadData();
    } catch {
      say('Failed to update featured status');
    }
  };

  const handleDeleteWithConfirm = async (id: string, title: string) => {
    try {
      await deleteOpportunityAdmin(id);
      try {
        await recordAuditLog({
          adminId: user?.uid || 'admin',
          adminEmail: user?.email || 'admin@pixelminds.org',
          action: 'Deleted opportunity',
          targetType: 'opportunity',
          targetId: id,
          reason: title
        });
      } catch (logErr) {
        console.warn('Audit log write note:', logErr);
      }
      say('Opportunity permanently deleted');
      loadData();
    } catch (err: any) {
      console.error('Error deleting opportunity:', err);
      say(err?.message || 'Failed to delete opportunity');
    }
  };

  return (
    <div className="space-y-4">
      {/* Search & Comprehensive Filters */}
      <div className="bg-white/80 dark:bg-transparent p-4 rounded-2xl border border-slate-200/80 dark:border-white/10 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[200px] max-w-md">
            <Search size={15} className="absolute left-3 top-2.5 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by title or organizer..."
              className="w-full pl-9 pr-3 py-2 rounded-full border border-slate-200 dark:border-white/15 text-xs bg-white dark:bg-[#0F1E36] text-slate-900 dark:text-white placeholder-slate-400 outline-none focus:border-sky-400"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
          <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="rounded-full border border-slate-200 dark:border-white/15 px-3.5 py-1.5 text-xs font-semibold outline-none focus:border-sky-400 bg-white dark:bg-[#0F1E36] text-slate-900 dark:text-white cursor-pointer">
            <option value="All">All Statuses</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
            <option value="pending">Pending</option>
            <option value="archived">Archived</option>
            <option value="expired">Expired</option>
            <option value="rejected">Rejected</option>
          </select>

          <select value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)} className="rounded-full border border-slate-200 dark:border-white/15 px-3.5 py-1.5 text-xs font-semibold outline-none focus:border-sky-400 bg-white dark:bg-[#0F1E36] text-slate-900 dark:text-white cursor-pointer">
            <option value="All">All Categories</option>
            {cats.map(c => <option key={c} value={c}>{c}</option>)}
          </select>

          <select value={sourceFilter} onChange={e => setSourceFilter(e.target.value)} className="rounded-full border border-slate-200 dark:border-white/15 px-3.5 py-1.5 text-xs font-semibold outline-none focus:border-sky-400 bg-white dark:bg-[#0F1E36] text-slate-900 dark:text-white cursor-pointer">
            <option value="All">All Sources</option>
            <option value="admin">Source: Admin</option>
            <option value="user">Source: User</option>
          </select>

          <select value={sortBy} onChange={(e: any) => setSortBy(e.target.value)} className="rounded-full border border-slate-200 dark:border-white/15 px-3.5 py-1.5 text-xs font-semibold outline-none focus:border-sky-400 bg-white dark:bg-[#0F1E36] text-slate-900 dark:text-white cursor-pointer ml-auto">
            <option value="newest">Sort: Newest</option>
            <option value="deadline">Sort: Deadline</option>
            <option value="views">Sort: Most Viewed</option>
          </select>

          <span className="text-slate-500 dark:text-slate-400 font-medium">{filteredList.length} matching</span>
        </div>
      </div>

      <Card className="overflow-hidden bg-white dark:bg-transparent border border-slate-200/80 dark:border-white/10">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-xs">
            <thead className="bg-slate-50/80 dark:bg-white/[0.03] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider border-b border-slate-100 dark:border-white/10">
              <tr>
                <th className="px-4 py-3">Title &amp; Organizer</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Source</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Featured</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/10">
              {paginateItems(filteredList, currentPage, PAGE_SIZE).map((o: any) => (
                <tr key={o.id} className="hover:bg-slate-50/60 dark:hover:bg-white/[0.03] transition">
                  <td className="px-4 py-3.5 max-w-[220px]">
                    <div className="font-bold text-slate-900 dark:text-white truncate">{o.title}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{o.organizer}</div>
                  </td>
                  <td className="px-4 py-3.5 text-slate-600">{o.category}</td>
                  <td className="px-4 py-3.5">
                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${o.source === 'admin' ? 'bg-purple-50 text-purple-700 border-purple-200' : 'bg-slate-50/80 dark:bg-white/[0.03] text-slate-700 border-slate-200'}`}>
                      {o.source === 'admin' ? 'Admin' : 'User'}
                    </span>
                  </td>
                  <td className="px-4 py-3.5">
                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border capitalize ${
                      o.status === 'published' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                      o.status === 'draft' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                      o.status === 'archived' ? 'bg-slate-100/80 dark:bg-white/[0.06] text-slate-600 border-slate-200' :
                      o.status === 'expired' ? 'bg-rose-50 text-rose-700 border-rose-200' :
                      'bg-slate-50/80 dark:bg-white/[0.03] text-slate-700 border-slate-200'
                    }`}>
                      {o.status}
                    </span>
                  </td>
                  <td className="px-4 py-3.5">
                    <button
                      onClick={() => handleToggleFeature(o.id, !!o.featured, o.title)}
                      className={`text-xs font-bold px-2 py-0.5 rounded-md border transition ${
                        o.featured
                          ? 'bg-amber-50 text-amber-700 border-amber-300 hover:bg-amber-100'
                          : 'bg-slate-50/80 dark:bg-white/[0.03] text-slate-400 border-slate-200 hover:bg-slate-100/80 dark:bg-white/[0.06]'
                      }`}
                    >
                      {o.featured ? 'Featured' : 'Standard'}
                    </button>
                  </td>
                  <td className="px-4 py-3.5 text-right space-x-1.5 whitespace-nowrap">
                    {o.status === 'draft' && (
                      <Btn v="outline" onClick={() => handleUpdateStatus(o.id, 'published', o.title)} className="!py-1 !px-2 !min-h-7 !text-[11px] text-emerald-600 border-emerald-200 bg-emerald-50 hover:bg-emerald-100">Publish</Btn>
                    )}
                    {o.status === 'published' && (
                      <Btn v="outline" onClick={() => handleUpdateStatus(o.id, 'draft', o.title)} className="!py-1 !px-2 !min-h-7 !text-[11px] text-amber-600 border-amber-200 bg-amber-50 hover:bg-amber-100">Unpublish</Btn>
                    )}
                    <Btn v="outline" onClick={() => { setEditingOpp(o); setView('edit'); }} className="!py-1 !px-2 !min-h-7 !text-[11px]">Edit</Btn>
                    <Btn v="danger" onClick={() => setDeleteOppTarget({ id: o.id, title: o.title })} className="!py-1 !px-2 !min-h-7 !text-[11px]">Delete</Btn>
                  </td>
                </tr>
              ))}
              {filteredList.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    No opportunities found matching your criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="px-4 pb-4">
          <Pagination
            currentPage={currentPage}
            totalPages={Math.ceil(filteredList.length / PAGE_SIZE)}
            totalItems={filteredList.length}
            pageSize={PAGE_SIZE}
            onPageChange={setCurrentPage}
          />
        </div>
      </Card>

      <ConfirmModal
        isOpen={Boolean(deleteOppTarget)}
        title="Delete Opportunity"
        message={`Are you sure you want to permanently delete "${deleteOppTarget?.title}"?`}
        confirmLabel="Delete Opportunity"
        variant="danger"
        onConfirm={() => {
          if (deleteOppTarget) {
            handleDeleteWithConfirm(deleteOppTarget.id, deleteOppTarget.title);
            setDeleteOppTarget(null);
          }
        }}
        onCancel={() => setDeleteOppTarget(null)}
      />
    </div>
  );
};

export function Admin() {
  const navigate = useNavigate();
  const [t, setT] = useState('Overview');
  const [pendingOpps, setPendingOpps] = useState<any[]>([]);
  const [allOppsList, setAllOppsList] = useState<any[]>([]);
  const [usersList, setUsersList] = useState<UserType[]>([]);
  const [communityPosts, setCommunityPosts] = useState<CommunityPost[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [totals, setTotals] = useState<Awaited<ReturnType<typeof getAdminPixelTotals>> | null>(null);
  const [pixelTransactions, setPixelTransactions] = useState<any[]>([]);
  const [rewardConfig, setRewardConfig] = useState<RewardConfig>(DEFAULT_REWARD_CONFIG);
  const [savingConfig, setSavingConfig] = useState(false);
  const { user } = useAuth();
  const { say } = useApp();

  // Dialog States
  const [selectedUserForPixel, setSelectedUserForPixel] = useState<UserType | null>(null);
  const [pixelAmount, setPixelAmount] = useState<number>(25);
  const [pixelReason, setPixelReason] = useState<string>('');
  const [adjustingPixel, setAdjustingPixel] = useState(false);

  // New Announcement State
  const [showCreateAnnouncement, setShowCreateAnnouncement] = useState(false);
  const [annTitle, setAnnTitle] = useState('');
  const [annMessage, setAnnMessage] = useState('');
  const [annCtaText, setAnnCtaText] = useState('Learn More');
  const [annCtaLink, setAnnCtaLink] = useState('');
  const [annImageUrl, setAnnImageUrl] = useState('');
  const [uploadingAnnImage, setUploadingAnnImage] = useState(false);

  // Admin Community Post State
  const [showCreatePost, setShowCreatePost] = useState(false);
  const [postTitle, setPostTitle] = useState('');
  const [postText, setPostText] = useState('');
  const [postCategory, setPostCategory] = useState('Announcements');
  const [postLink, setPostLink] = useState('');

  // Dedicated Admin Notifications State
  const [adminNotifications, setAdminNotifications] = useState<AdminSentNotification[]>([]);
  const [showCreateNotif, setShowCreateNotif] = useState(false);
  const [notifTitle, setNotifTitle] = useState('');
  const [notifMessage, setNotifMessage] = useState('');
  const [notifTarget, setNotifTarget] = useState<'self' | 'everyone' | 'user'>('self');
  const [notifTargetUserId, setNotifTargetUserId] = useState<string>('');
  const [notifLink, setNotifLink] = useState('');
  const [notifType, setNotifType] = useState<'system' | 'announcement' | 'opportunity' | 'offer' | 'reminder'>('system');
  const [sendingNotif, setSendingNotif] = useState(false);

  // Dedicated Reports & Moderation State
  const [reportsList, setReportsList] = useState<ReportItem[]>([]);
  const [reportFilter, setReportFilter] = useState<'all' | 'pending' | 'opportunity' | 'post' | 'user' | 'resolved'>('all');
  const [resolvingReportId, setResolvingReportId] = useState<string | null>(null);

  // Admin Search, Filter & Pagination State
  const ADMIN_PAGE_SIZE = 12;
  const [repSearch, setRepSearch] = useState('');
  const [repPage, setRepPage] = useState(1);
  const [postPage, setPostPage] = useState(1);
  const [notifPage, setNotifPage] = useState(1);
  const [userSearch, setUserSearch] = useState('');
  const [userStatusFilter, setUserStatusFilter] = useState<'all' | 'active' | 'suspended' | 'admin'>('all');
  const [userPage, setUserPage] = useState(1);
  const [pixelSearch, setPixelSearch] = useState('');
  const [pixelTypeFilter, setPixelTypeFilter] = useState<'all' | 'earned' | 'deducted'>('all');
  const [pixelPage, setPixelPage] = useState(1);
  const [logSearch, setLogSearch] = useState('');
  const [logTargetFilter, setLogTargetFilter] = useState<string>('all');
  const [logPage, setLogPage] = useState(1);

  useEffect(() => { setRepPage(1); }, [repSearch, reportFilter]);
  useEffect(() => { setUserPage(1); }, [userSearch, userStatusFilter]);
  useEffect(() => { setPixelPage(1); }, [pixelSearch, pixelTypeFilter]);
  useEffect(() => { setLogPage(1); }, [logSearch, logTargetFilter]);
  useEffect(() => { setRepPage((page) => Math.min(page, Math.max(1, Math.ceil(reportsList.length / ADMIN_PAGE_SIZE)))); }, [reportsList.length]);
  useEffect(() => { setPostPage((page) => Math.min(page, Math.max(1, Math.ceil(communityPosts.length / ADMIN_PAGE_SIZE)))); }, [communityPosts.length]);
  useEffect(() => { setNotifPage((page) => Math.min(page, Math.max(1, Math.ceil(adminNotifications.length / ADMIN_PAGE_SIZE)))); }, [adminNotifications.length]);
  useEffect(() => { setUserPage((page) => Math.min(page, Math.max(1, Math.ceil(usersList.length / ADMIN_PAGE_SIZE)))); }, [usersList.length]);
  useEffect(() => { setPixelPage((page) => Math.min(page, Math.max(1, Math.ceil(pixelTransactions.length / ADMIN_PAGE_SIZE)))); }, [pixelTransactions.length]);
  useEffect(() => { setLogPage((page) => Math.min(page, Math.max(1, Math.ceil(auditLogs.length / ADMIN_PAGE_SIZE)))); }, [auditLogs.length]);

  // Modern Confirmation Modal State
  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    confirmLabel?: string;
    variant?: 'danger' | 'warning';
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {}
  });

  const loadData = async () => {
    try {
      const [pending, all, uList, posts, anns, logs, config, notifs, reports, pxTx, metrics] = await Promise.all([
        getPendingSubmissions().catch((err) => { console.warn('Pending submissions load error:', err); return []; }),
        getAllOpportunities().catch((err) => { console.warn('All opps load error:', err); return []; }),
        getAllUsersAdmin().catch((err) => { console.warn('Users load error:', err); return []; }),
        getCommunityPosts(true).catch((err) => { console.warn('Community posts load error:', err); return []; }),
        getAnnouncements(false).catch((err) => { console.warn('Announcements load error:', err); return []; }),
        getAuditLogs(50).catch((err) => { console.warn('Audit logs load error:', err); return []; }),
        getRewardConfig().catch((err) => { console.warn('Reward config load error:', err); return DEFAULT_REWARD_CONFIG; }),
        getAdminSentNotifications().catch((err) => { console.warn('Admin notifications load error:', err); return []; }),
        getAllReports().catch((err) => { console.warn('Reports load error:', err); return []; }),
        getPixelTransactions().catch((err) => { console.warn('Pixel transactions load error:', err); return []; }),
        getAdminPixelTotals().catch(() => null)
      ]);
      setPendingOpps(pending);
      setAllOppsList(all);
      setUsersList(uList);
      setCommunityPosts(posts);
      setAnnouncements(anns);
      setAuditLogs(logs);
      setRewardConfig(config);
      setAdminNotifications(notifs);
      setReportsList(reports);
      setPixelTransactions(pxTx);
      setTotals(metrics);
    } catch (err) {
      console.error('Failed to load admin data:', err);
    }
  };

  // Verification Inspection & Rejection Dialog States
  const [selectedSubmissionForDetails, setSelectedSubmissionForDetails] = useState<any | null>(null);
  const [rejectingSubmissionId, setRejectingSubmissionId] = useState<string | null>(null);
  const [rejectionModalReason, setRejectionModalReason] = useState<string>('');

  useEffect(() => {
    loadData();
  }, []);

  const handleUpdateStatus = async (id: string, status: 'published' | 'rejected', reason?: string) => {
    const opp = pendingOpps.find(o => o.id === id);
    try {
      await updateOpportunityAdmin(id, { status, rejectionReason: reason, adminNotes: reason });
      await recordAuditLog({
        adminId: user?.uid || 'admin',
        adminEmail: user?.email || 'admin@pixelminds.org',
        action: `${status === 'published' ? 'Approved' : 'Rejected'} submission`,
        targetType: 'opportunity',
        targetId: id,
        reason: reason || opp?.title || 'User submission'
      });
      say(`Submission marked as ${status === 'published' ? 'approved & published' : 'rejected'} successfully`);
      loadData();
    } catch {
      say('Failed to update submission status');
    }
  };

  const handleSaveRewardConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    try {
      await updateRewardConfig(
        { uid: user?.uid || 'admin', email: user?.email || 'admin@pixelminds.org' },
        rewardConfig
      );
      say('Reward configuration saved successfully');
      loadData();
    } catch {
      say('Failed to save reward config');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleAdjustPixelSubmit = async () => {
    if (!selectedUserForPixel) return;
    if (!pixelReason.trim()) {
      say('Please provide a reason for the Pixel adjustment');
      return;
    }
    setAdjustingPixel(true);
    try {
      await adjustUserPixels(
        { uid: user?.uid || 'admin', email: user?.email || 'admin@pixelminds.org' },
        selectedUserForPixel.id,
        pixelAmount,
        pixelReason.trim()
      );
      say(`Pixel adjustment recorded (${pixelAmount >= 0 ? '+' : ''}${pixelAmount} Pixels)`);
      setSelectedUserForPixel(null);
      setPixelReason('');
      loadData();
    } catch {
      say('Failed to adjust user Pixels');
    } finally {
      setAdjustingPixel(false);
    }
  };

  const handleToggleUserSuspension = async (targetUser: UserType) => {
    const newStatus = targetUser.status === 'suspended' ? 'active' : 'suspended';
    const actionName = newStatus === 'suspended' ? 'suspend' : 'reactivate';
    setConfirmDialog({
      isOpen: true,
      title: `${actionName.charAt(0).toUpperCase() + actionName.slice(1)} User`,
      message: `Are you sure you want to ${actionName} user "${targetUser.displayName}"?`,
      confirmLabel: actionName.charAt(0).toUpperCase() + actionName.slice(1),
      variant: newStatus === 'suspended' ? 'danger' : 'warning',
      onConfirm: async () => {
        try {
          await toggleUserSuspension(
            { uid: user?.uid || 'admin', email: user?.email || 'admin@pixelminds.org' },
            targetUser.id,
            newStatus,
            `Admin clicked ${actionName}`
          );
          say(`User ${newStatus === 'suspended' ? 'suspended' : 'reactivated'} successfully`);
          loadData();
        } catch {
          say(`Failed to ${actionName} user`);
        }
      }
    });
  };

  const handleDeletePost = async (postId: string) => {
    setConfirmDialog({
      isOpen: true,
      title: 'Delete Community Post',
      message: 'Are you sure you want to permanently delete this community post?',
      confirmLabel: 'Delete Post',
      variant: 'danger',
      onConfirm: async () => {
        try {
          await deleteCommunityPost(
            { uid: user?.uid || 'admin', email: user?.email || 'admin@pixelminds.org' },
            postId
          );
          say('Community post deleted');
          loadData();
        } catch {
          say('Failed to delete post');
        }
      }
    });
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!postTitle.trim() || !postText.trim()) return;
    try {
      await createAdminCommunityPost(
        { uid: user?.uid || 'admin', email: user?.email || 'admin@pixelminds.org', displayName: (user as any)?.displayName || 'Pixel Admin' },
        {
          title: postTitle.trim(),
          text: postText.trim(),
          category: postCategory,
          link: postLink.trim() || undefined,
          status: 'published'
        }
      );
      say('Admin post published to feed');
      setPostTitle('');
      setPostText('');
      setPostLink('');
      setShowCreatePost(false);
      loadData();
    } catch {
      say('Failed to create post');
    }
  };

  const handleAnnImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAnnImage(true);
    try {
      const url = await uploadAnnouncementImage(file, user?.uid || (user as any)?.id);
      setAnnImageUrl(url);
      say('Announcement banner uploaded successfully');
    } catch (err: any) {
      console.error('Banner upload error:', err);
      say(err?.message || 'Failed to upload banner. You can also paste an image URL.');
    } finally {
      setUploadingAnnImage(false);
    }
  };

  const handleCreateAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annMessage.trim()) return;
    try {
      await createAnnouncement(
        { uid: user?.uid || 'admin', email: user?.email || 'admin@pixelminds.org' },
        {
          title: annTitle.trim(),
          message: annMessage.trim(),
          ctaText: annCtaText.trim() || undefined,
          ctaLink: annCtaLink.trim() || undefined,
          imageUrl: annImageUrl.trim() || undefined,
          startDate: Date.now(),
          endDate: Date.now() + 86400000 * 7,
          status: 'published'
        }
      );
      say('Announcement published on website');
      setAnnTitle('');
      setAnnMessage('');
      setAnnCtaText('Learn More');
      setAnnCtaLink('');
      setAnnImageUrl('');
      setShowCreateAnnouncement(false);
      loadData();
    } catch {
      say('Failed to create announcement');
    }
  };

  const handleSendAdminNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifTitle.trim() || !notifMessage.trim()) {
      say('Title and message are required.');
      return;
    }
    if (notifTarget === 'user' && !usersList.some(u => u.id === notifTargetUserId)) {
      say('Please select a specific recipient user.');
      return;
    }

    if (sendingNotif || !user) return;
    const destination = notifLink.trim();
    if (destination && !safeRedirectUrl(destination, '') && !safeUrl(destination)) {
      say('Enter a site path starting with / or a full HTTP or HTTPS link.');
      return;
    }
    if (notifTarget === 'everyone' && !window.confirm('Send this notification to all registered users? This may alert their devices immediately.')) return;
    setSendingNotif(true);
    try {
      const res = await sendAdminNotification({
        adminId: user?.uid,
        title: notifTitle.trim(),
        message: notifMessage.trim(),
        target: notifTarget === 'everyone' ? 'everyone' : 'user',
        targetUserId: notifTarget === 'self' ? user.uid : notifTarget === 'user' ? notifTargetUserId : undefined,
        link: notifLink.trim() || undefined,
        type: notifType
      });
      say(`Added to the inbox of ${res.count} recipient${res.count === 1 ? '' : 's'}!`);
      setNotifTitle('');
      setNotifMessage('');
      setNotifLink('');
      setNotifTarget('self');
      setNotifTargetUserId('');
      setShowCreateNotif(false);
      setNotifPage(1);
      setAdminNotifications(await getAdminSentNotifications());
    } catch (err: any) {
      console.error('Failed to send notification:', err);
      say(err?.message || 'Failed to send notification');
    } finally {
      setSendingNotif(false);
    }
  };

  const [deletingNotifId, setDeletingNotifId] = useState<string | null>(null);

  const handleDeleteNotification = async (notifId: string, title: string) => {
    setConfirmDialog({
      isOpen: true,
      title: 'Delete Notification',
      message: `Are you sure you want to delete notification "${title}"? This will also remove it from all recipients' inboxes.`,
      confirmLabel: 'Delete Notification',
      variant: 'danger',
      onConfirm: async () => {
        setDeletingNotifId(notifId);
        try {
          await deleteAdminNotification(notifId);
          await recordAuditLog({
            adminId: user?.uid || 'admin',
            adminEmail: user?.email || 'admin@pixelminds.org',
            action: 'Deleted notification',
            targetType: 'system' as any,
            targetId: notifId,
            reason: title
          });
          say('Notification deleted successfully');
          const updatedList = await getAdminSentNotifications();
          setAdminNotifications(updatedList);
        } catch (err: any) {
          console.error('Failed to delete notification:', err);
          say(err?.message || 'Failed to delete notification');
        } finally {
          setDeletingNotifId(null);
        }
      }
    });
  };

  const handleDeleteAnnouncement = async (annId: string) => {
    setConfirmDialog({
      isOpen: true,
      title: 'Delete Announcement',
      message: 'Are you sure you want to remove this announcement from the website?',
      confirmLabel: 'Delete Announcement',
      variant: 'danger',
      onConfirm: async () => {
        try {
          await deleteAnnouncement(
            { uid: user?.uid || 'admin', email: user?.email || 'admin@pixelminds.org' },
            annId
          );
          say('Announcement removed');
          loadData();
        } catch (err: any) {
          console.error('Failed to remove announcement:', err);
          say(err?.message || 'Failed to remove announcement');
        }
      }
    });
  };

  const handleResolveReport = async (reportId: string, notes?: string) => {
    setResolvingReportId(reportId);
    try {
      await resolveReport(reportId, notes || 'Verified and marked resolved by Admin', {
        uid: user?.uid || 'admin',
        email: user?.email || 'admin@pixelminds.org'
      });
      say('Report marked as resolved');
      const updated = await getAllReports();
      setReportsList(updated);
    } catch (err: any) {
      say(err?.message || 'Failed to resolve report');
    } finally {
      setResolvingReportId(null);
    }
  };

  const handleDismissReport = async (reportId: string) => {
    setResolvingReportId(reportId);
    try {
      await dismissReport(reportId, {
        uid: user?.uid || 'admin',
        email: user?.email || 'admin@pixelminds.org'
      });
      say('Report dismissed');
      const updated = await getAllReports();
      setReportsList(updated);
    } catch (err: any) {
      say(err?.message || 'Failed to dismiss report');
    } finally {
      setResolvingReportId(null);
    }
  };

  const handleDeleteReportedItem = async (report: ReportItem) => {
    const isUserReport = report.targetType === 'user';
    setConfirmDialog({
      isOpen: true,
      title: isUserReport
        ? 'Suspend Reported User'
        : `Delete Reported ${report.targetType === 'post' ? 'Post' : 'Opportunity'}`,
      message: isUserReport
        ? 'Are you sure you want to suspend this reported user account and mark the report resolved?'
        : `Are you sure you want to permanently delete this reported ${report.targetType}? This will delete the content from the website immediately.`,
      confirmLabel: isUserReport ? 'Suspend User' : 'Delete Item',
      variant: 'danger',
      onConfirm: async () => {
        setResolvingReportId(report.id);
        try {
          await deleteReportedItem(report.id, report.targetType, report.targetId, {
            uid: user?.uid || 'admin',
            email: user?.email || 'admin@pixelminds.org'
          });
          say(isUserReport ? 'Reported user suspended and report resolved' : `Reported ${report.targetType} deleted permanently and report resolved`);
          loadData();
          const updated = await getAllReports();
          setReportsList(updated);
        } catch (err: any) {
          say(err?.message || 'Failed to process reported item');
        } finally {
          setResolvingReportId(null);
        }
      }
    });
  };

  // Real dashboard metrics
  const totalViews = allOppsList.reduce((acc, o) => acc + (o.views || 0), 0);
  const totalApplyClicks = allOppsList.reduce((acc, o) => acc + (o.applyClicks || 0), 0);

  const publishedCount = allOppsList.filter(o => o.status === 'published').length;
  const filteredUserRows = usersList.filter((u) => {
    if (userStatusFilter === 'active' && u.status === 'suspended') return false;
    if (userStatusFilter === 'suspended' && u.status !== 'suspended') return false;
    if (userStatusFilter === 'admin' && u.role !== 'admin') return false;
    const q = userSearch.trim().toLowerCase();
    return !q || [u.displayName, u.email, u.role, u.status]
      .filter(Boolean)
      .some((v) => String(v).toLowerCase().includes(q));
  });

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:py-8 space-y-6">
      {/* Top Header with Back Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200/80 dark:border-white/10">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-white dark:bg-transparent text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-white/10 hover:border-sky-400 dark:hover:border-sky-500 transition cursor-pointer"
          >
            <ArrowLeft size={14} />
            <span>Back</span>
          </button>
          <h1 className="font-['Outfit',sans-serif] text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
            {t}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {t === 'Overview' && (
            <Btn type="button" className="!text-xs !rounded-full !px-3 !py-2"
              onClick={() => { setT('Notifications'); setShowCreateNotif(true); }}>
              <Send size={14} /> Send notification
            </Btn>
          )}
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-white dark:bg-transparent hover:border-sky-400 text-slate-700 dark:text-slate-200 hover:text-sky-600 dark:hover:text-sky-400 border border-slate-200 dark:border-white/10 transition"
            title="Return to public website"
          >
            <ExternalLink size={13} />
            <span>Return to Website</span>
          </Link>
        </div>
      </div>

      {/* Horizontal Tab Navigation (No Sidebar) */}
      <nav className="flex gap-1.5 overflow-x-auto pb-1.5 pm-scrollbar-x">
        {adminTabs.map(([n, I]) => {
          const isActive = t === n;
          return (
            <button
              key={n}
              onClick={() => setT(n)}
              className={`flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
                isActive
                  ? 'bg-sky-500/15 text-sky-600 dark:bg-sky-400/15 dark:text-sky-400 ring-1 ring-sky-500/30 dark:ring-sky-400/30'
                  : 'bg-white dark:bg-transparent text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/20 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <I size={14} className={isActive ? 'text-sky-600 dark:text-sky-400' : 'text-slate-400 dark:text-slate-500'} />
              <span>{n}</span>
              {n === 'Submissions' && pendingOpps.length > 0 && (
                <span className="rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 px-1.5 py-0.5 text-[10px] font-bold">
                  {pendingOpps.length}
                </span>
              )}
              {n === 'Reports & Moderation' && reportsList.filter(r => r.status === 'pending').length > 0 && (
                <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                  {reportsList.filter(r => r.status === 'pending').length}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Admin Panel Body */}
      <section className="min-w-0 space-y-6">

        {t === 'Advertising' && <AdSettings />}

        {/* OVERVIEW TAB */}
        {t === 'Overview' && (
          <>
            <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
              {[
                ['Live Opportunities', publishedCount.toString()],
                ['Pending Review', pendingOpps.length.toString()],
                ['Registered Users', totals?.users.toLocaleString('en-IN') ?? 'Unavailable'],
                ['Pixels Issued', totals?.issued.toLocaleString('en-IN') ?? 'Unavailable'],
                ['Pixels Spent', totals?.spent.toLocaleString('en-IN') ?? 'Unavailable'],
                ['Other Deductions', totals?.deducted.toLocaleString('en-IN') ?? 'Unavailable'],
                ['Total Views', totalViews.toLocaleString('en-IN')],
                ['Apply Clicks', totalApplyClicks.toLocaleString('en-IN')],
                ['Community Posts', communityPosts.length.toString()],
                ['Active Announcements', announcements.filter(a => a.status === 'published').length.toString()]
              ].map(([l, v]) => (
                <Card key={l as string} className="p-4 pm-glass-card bg-white/85 backdrop-blur-xl border border-white/90 shadow-sm text-[#0e1b33]">
                  <p className="text-[10px] font-bold text-[#8C827A] uppercase tracking-wider">{l}</p>
                  <p className="mt-1 font-['Outfit',sans-serif] text-2xl font-extrabold text-[#16171D]">{v}</p>
                </Card>
              ))}
            </div>

            <Card className="overflow-hidden pm-glass-card bg-white/85 backdrop-blur-xl border border-white/90 shadow-sm text-[#0e1b33]">
              <div className="border-b border-black/8 p-4 font-bold text-sm text-[#16171D] flex justify-between items-center">
                <span>Pending Community Submissions</span>
                <span className="text-xs font-semibold text-[#8C827A]">{pendingOpps.length} awaiting review</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[540px] text-left text-xs">
                  <thead className="bg-slate-50/80 dark:bg-white/[0.03] text-slate-500 font-bold uppercase tracking-wider border-b border-slate-200/70 dark:border-white/10">
                    <tr>
                      <th className="px-4 py-3">Title</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3">Organizer</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pendingOpps.map((o) => (
                      <tr key={o.id} className="hover:bg-slate-50/60 dark:hover:bg-white/[0.03] transition">
                        <td className="px-4 py-3.5 font-bold text-slate-900">{o.title}</td>
                        <td className="px-4 py-3.5">{o.category}</td>
                        <td className="px-4 py-3.5 text-slate-600">{o.organizer}</td>
                        <td className="px-4 py-3.5">
                          <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700 border border-amber-200">
                            <Clock size={11} /> Pending
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right space-x-1.5 whitespace-nowrap">
                          <Btn v="outline" onClick={() => setSelectedSubmissionForDetails(o)} className="!py-1 !px-2.5 !text-[11px] !min-h-7">
                            View Details
                          </Btn>
                          <Btn onClick={() => handleUpdateStatus(o.id, 'published')} className="!py-1 !px-2.5 !text-[11px] !min-h-7 bg-emerald-600 hover:bg-emerald-700">
                            Approve
                          </Btn>
                          <Btn v="danger" onClick={() => { setRejectingSubmissionId(o.id); setRejectionModalReason(''); }} className="!py-1 !px-2.5 !text-[11px] !min-h-7">
                            Reject
                          </Btn>
                        </td>
                      </tr>
                    ))}
                    {pendingOpps.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-4 py-8 text-center text-slate-400">No pending submissions. All reviewed!</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          </>
        )}

        {/* SUBMISSIONS TAB */}
        {t === 'Submissions' && (
          <Card className="overflow-hidden bg-white dark:bg-transparent border border-slate-200/80 dark:border-white/10">
            <div className="border-b border-slate-200/70 dark:border-white/10 p-4 font-bold text-sm text-slate-900 dark:text-white flex justify-between items-center">
              <span>Community Opportunity Submissions Queue</span>
              <span className="text-xs font-semibold text-slate-500">{pendingOpps.length} pending</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[650px] text-left text-xs">
                <thead className="bg-slate-50/80 dark:bg-white/[0.03] text-slate-500 font-bold uppercase tracking-wider border-b border-slate-200/70 dark:border-white/10">
                  <tr>
                    <th className="px-4 py-3">Title &amp; Link</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Submitted By</th>
                    <th className="px-4 py-3">Mode</th>
                    <th className="px-4 py-3 text-right">Moderation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pendingOpps.map((o) => (
                    <tr key={o.id} className="hover:bg-slate-50/60 dark:hover:bg-white/[0.03] transition">
                      <td className="px-4 py-3.5">
                        <div className="font-bold text-slate-900">{o.title}</div>
                        <a href={o.officialUrl} target="_blank" rel="noreferrer" className="text-[11px] text-sky-600 hover:underline flex items-center gap-1 mt-0.5">
                          <span className="min-w-0 whitespace-normal [overflow-wrap:anywhere]">{o.officialUrl}</span>
                          <ExternalLink size={10} className="shrink-0" />
                        </a>
                      </td>
                      <td className="px-4 py-3.5">{o.category}</td>
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-slate-800">{o.submitterName || 'User'}</div>
                        <div className="text-[11px] text-slate-400 font-mono truncate max-w-[150px]">
                          {o.submitterEmail || o.createdBy}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 capitalize">{o.mode}</td>
                      <td className="px-4 py-3.5 text-right space-x-1.5 whitespace-nowrap">
                        <Btn v="outline" onClick={() => setSelectedSubmissionForDetails(o)} className="!py-1 !px-2.5 !text-[11px] !min-h-7">
                          View Details
                        </Btn>
                        <Btn onClick={() => handleUpdateStatus(o.id, 'published')} className="!py-1 !px-2.5 !text-[11px] !min-h-7 bg-emerald-600 hover:bg-emerald-700">
                          Approve
                        </Btn>
                        <Btn v="danger" onClick={() => { setRejectingSubmissionId(o.id); setRejectionModalReason(''); }} className="!py-1 !px-2.5 !text-[11px] !min-h-7">
                          Reject
                        </Btn>
                      </td>
                    </tr>
                  ))}
                  {pendingOpps.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-4 py-12 text-center text-slate-400">
                        No pending community submissions in queue.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        {/* REPORTS & MODERATION TAB */}
        {t === 'Reports & Moderation' && (() => {
          const filteredReports = reportsList.filter((r) => {
            const matchesFilter = reportFilter === 'all'
              || (reportFilter === 'pending' && r.status === 'pending')
              || (reportFilter === 'opportunity' && r.targetType === 'opportunity')
              || (reportFilter === 'post' && r.targetType === 'post')
              || (reportFilter === 'user' && r.targetType === 'user')
              || (reportFilter === 'resolved' && (r.status === 'resolved' || r.status === 'dismissed'));
            return matchesFilter && (!repSearch.trim() || JSON.stringify(r).toLowerCase().includes(repSearch.trim().toLowerCase()));
          });

          return (
            <div className="space-y-4">
              {/* Filter Tabs & Search */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                {[
                  { id: 'all', label: `All Reports (${reportsList.length})` },
                  { id: 'pending', label: `Pending (${reportsList.filter(r => r.status === 'pending').length})` },
                  { id: 'opportunity', label: `Opportunities (${reportsList.filter(r => r.targetType === 'opportunity').length})` },
                  { id: 'post', label: `Feed Posts (${reportsList.filter(r => r.targetType === 'post').length})` },
                  { id: 'user', label: `Users (${reportsList.filter(r => r.targetType === 'user').length})` },
                  { id: 'resolved', label: `Resolved (${reportsList.filter(r => r.status === 'resolved' || r.status === 'dismissed').length})` }
                ].map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setReportFilter(f.id as any)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                      reportFilter === f.id
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'bg-white/80 text-slate-600 border border-slate-200/80 hover:bg-slate-100/80 dark:bg-white/[0.06]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
                </div>
                <div className="relative w-full sm:w-64 shrink-0">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={repSearch}
                    onChange={(e) => setRepSearch(e.target.value)}
                    placeholder="Search reports..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.04] text-xs text-slate-900 dark:text-white outline-none focus:border-sky-400"
                  />
                </div>
              </div>

              {/* Reports List */}
              <div className="space-y-3">
                {paginateItems(filteredReports, repPage, ADMIN_PAGE_SIZE).map((report) => {
                  const isPending = report.status === 'pending';
                  const isOpportunity = report.targetType === 'opportunity';
                  const isResolving = resolvingReportId === report.id;

                  return (
                    <Card key={report.id} className="p-4 pm-glass-card bg-white/90 border border-white/90 shadow-xs space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200/70 dark:border-white/10 pb-2.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-bold border ${
                            isOpportunity
                              ? 'bg-sky-50 text-sky-700 border-sky-200'
                              : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                          }`}>
                            {isOpportunity ? <FileText size={11} /> : <MessageSquare size={11} />}
                            {isOpportunity ? 'Opportunity' : 'Community Post'}
                          </span>

                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold capitalize border ${
                            report.status === 'pending'
                              ? 'bg-amber-50 text-amber-700 border-amber-200'
                              : report.status === 'resolved'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-slate-50/80 dark:bg-white/[0.03] text-slate-600 border-slate-200'
                          }`}>
                            {report.status === 'pending' ? <Clock size={10} /> : report.status === 'resolved' ? <CheckCircle2 size={10} /> : <XCircle size={10} />}
                            {report.status}
                          </span>

                          <span className="text-[11px] text-slate-400">
                            Reported on {new Date(report.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>

                        <div className="text-[11px] text-slate-500 font-medium">
                          Reported by: <span className="font-semibold text-slate-800">{report.reporterEmail || report.reporterId || 'Anonymous'}</span>
                        </div>
                      </div>

                      {/* Reason & Content */}
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-700">Flagged Reason:</span>
                          <span className="text-xs font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                            {report.reason}
                          </span>
                        </div>

                        {report.details && (
                          <div className="text-xs text-slate-600 bg-slate-50/80 dark:bg-white/[0.03] p-2.5 rounded-xl border border-slate-200/60">
                            <span className="font-bold text-slate-700 block text-[11px] mb-0.5">Reporter Context / Explanation:</span>
                            {report.details}
                          </div>
                        )}

                        {/* Reported Item Details */}
                        <div className="rounded-xl border border-blue-100 bg-blue-50/40 p-3 text-xs space-y-1">
                          <div className="font-bold text-slate-800 flex items-center justify-between">
                            <span>Item Identifier: <span className="font-mono text-[11px] text-blue-700 font-semibold">{report.targetId}</span></span>
                            {isOpportunity && (
                              <Link
                                to={`/opportunities/${report.targetId}`}
                                target="_blank"
                                rel="noreferrer"
                                className="text-blue-600 hover:underline inline-flex items-center gap-1 font-semibold text-[11px]"
                              >
                                View Live Opportunity <ExternalLink size={11} />
                              </Link>
                            )}
                          </div>
                          {report.targetTitle && (
                            <p className="text-slate-700 font-semibold">
                              Target: <span className="font-bold text-slate-900">{report.targetTitle}</span>
                            </p>
                          )}
                          {report.targetSnippet && (
                            <p className="text-slate-600 italic bg-white/70 p-2 rounded-lg border border-slate-200/50 mt-1">
                              "{report.targetSnippet}"
                            </p>
                          )}
                        </div>

                        {report.notes && (
                          <div className="text-xs text-slate-500 italic">
                            Admin note: {report.notes}
                          </div>
                        )}
                      </div>

                      {/* Action Buttons for Pending Reports */}
                      {isPending && (
                        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200/70 dark:border-white/10">
                          <button
                            type="button"
                            disabled={isResolving}
                            onClick={() => handleDismissReport(report.id)}
                            className="px-3 py-1.5 rounded-xl text-xs font-bold border border-slate-200 text-slate-600 hover:bg-slate-100/80 dark:bg-white/[0.06] transition disabled:opacity-50 cursor-pointer"
                          >
                            Dismiss Report
                          </button>
                          <button
                            type="button"
                            disabled={isResolving}
                            onClick={() => handleResolveReport(report.id)}
                            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition disabled:opacity-50 cursor-pointer inline-flex items-center gap-1.5"
                          >
                            <CheckCircle2 size={13} />
                            Mark Resolved
                          </button>
                          <button
                            type="button"
                            disabled={isResolving}
                            onClick={() => handleDeleteReportedItem(report)}
                            className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white shadow-xs transition disabled:opacity-50 cursor-pointer inline-flex items-center gap-1.5"
                          >
                            <Trash2 size={13} />
                            {report.targetType === 'user' ? 'Suspend User' : 'Verify & Delete Content'}
                          </button>
                        </div>
                      )}
                    </Card>
                  );
                })}

                {filteredReports.length === 0 && (
                  <Card className="p-10 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center space-y-2">
                      <div className="grid h-12 w-12 place-items-center rounded-2xl bg-emerald-50 text-emerald-600">
                        <CheckCircle2 size={24} />
                      </div>
                      <p className="text-sm font-bold text-slate-700">No reports in this view</p>
                      <p className="text-xs text-slate-400">All community submissions and opportunities are currently in good standing.</p>
                    </div>
                  </Card>
                )}
              </div>
              <Pagination
                currentPage={repPage}
                totalPages={Math.ceil(filteredReports.length / ADMIN_PAGE_SIZE)}
                totalItems={filteredReports.length}
                pageSize={ADMIN_PAGE_SIZE}
                onPageChange={setRepPage}
              />
            </div>
          );
        })()}

        {/* OPPORTUNITIES CMS TAB */}
        {t === 'Opportunities' && (
          <AdminCMS allOppsList={allOppsList} loadData={loadData} />
        )}

        {/* COMMUNITY POSTS TAB */}
        {t === 'Community Posts' && (
          <div className="space-y-4">

            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Community Posts</h3>
              <Btn type="button" onClick={() => setShowCreatePost((visible) => !visible)} aria-expanded={showCreatePost}>
                {showCreatePost ? 'Cancel' : '+ Create Community Post'}
              </Btn>
            </div>

            {showCreatePost && (
              <Card className="p-5 pm-glass-card bg-white/85 backdrop-blur-xl border border-white/90 shadow-sm text-[#0e1b33]">
                <form onSubmit={handleCreatePost} className="space-y-3">
                  <h4 className="font-bold text-xs uppercase tracking-wider text-[#16171D]">New Admin Post</h4>
                  <div>
                    <label className="text-xs font-semibold text-[#5D574F] block mb-1">Title <span className="text-rose-500">*</span></label>
                    <input
                      type="text"
                      value={postTitle}
                      onChange={e=>setPostTitle(e.target.value)}
                      placeholder="Post title (compulsory)..."
                      className="w-full rounded-xl border border-black/10 bg-white/80 p-2.5 text-xs outline-none focus:border-[#C5A059] text-[#16171D] font-bold"
                      required
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[#5D574F] block mb-1">Category</label>
                    <select value={postCategory} onChange={e=>setPostCategory(e.target.value)} className="w-full rounded-xl border border-black/10 bg-white/80 p-2.5 text-xs outline-none focus:border-[#C5A059] text-[#16171D]">
                      {['Announcements', 'Internships', 'Hackathons', 'Jobs', 'Workshops', 'Scholarships', 'Competitions', 'Events', 'Courses', 'Tech Updates'].map(c => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[#5D574F] block mb-1">Description <span className="text-rose-500">*</span></label>
                    <textarea
                      rows={3}
                      value={postText}
                      onChange={e=>setPostText(e.target.value)}
                      placeholder="Write your announcement or community update here..."
                      className="w-full rounded-xl border border-black/10 bg-white/80 p-2.5 text-xs outline-none focus:border-[#C5A059] text-[#16171D]"
                      required
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[#5D574F] block mb-1">Resource Link (optional)</label>
                    <input
                      type="url"
                      value={postLink}
                      onChange={e=>setPostLink(e.target.value)}
                      placeholder="https://example.com"
                      className="w-full rounded-xl border border-black/10 bg-white/80 p-2 text-xs outline-none focus:border-[#C5A059] text-[#16171D]"
                    />
                  </div>
                  <div className="flex justify-end gap-2 pt-2">
                    <Btn v="outline" onClick={() => setShowCreatePost(false)} className="!text-xs !rounded-full !px-4">Cancel</Btn>
                    <Btn type="submit" className="!text-xs !rounded-full !px-5">Publish to Feed</Btn>
                  </div>
                </form>
              </Card>
            )}

            <Card className="overflow-hidden bg-white dark:bg-transparent border border-slate-200/80 dark:border-white/10">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-left text-xs">
                  <thead className="bg-slate-50/80 dark:bg-white/[0.03] text-slate-500 font-bold uppercase tracking-wider border-b border-slate-200/70 dark:border-white/10">
                    <tr>
                      <th className="px-4 py-3">Author</th>
                      <th className="px-4 py-3">Title / Content</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3">Source</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {paginateItems(communityPosts, postPage, ADMIN_PAGE_SIZE).map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50/60 dark:hover:bg-white/[0.03] transition">
                        <td className="px-4 py-3.5 font-bold text-slate-900 dark:text-white">{p.user}</td>
                        <td className="px-4 py-3.5 max-w-[280px]">
                          {p.title && <p className="font-bold text-slate-900 dark:text-white truncate">{p.title}</p>}
                          <p className="text-slate-600 dark:text-slate-300 truncate">{p.description || p.text}</p>
                        </td>
                        <td className="px-4 py-3.5 text-slate-600">{p.category || 'Discussion'}</td>
                        <td className="px-4 py-3.5">
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${p.source === 'admin' ? 'bg-purple-50 text-purple-700 border-purple-200' : 'bg-slate-50/80 dark:bg-white/[0.03] text-slate-700 border-slate-200'}`}>
                            {p.source === 'admin' ? 'Admin' : 'User'}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <Btn
                            v="danger"
                            onClick={() => handleDeletePost(p.id)}
                            className="!py-1 !px-2.5 !text-[11px] !min-h-7"
                          >
                            Delete
                          </Btn>
                        </td>
                      </tr>
                    ))}
                    {communityPosts.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-4 py-8 text-center text-slate-400">No community posts found.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div className="px-4 pb-4">
                <Pagination
                  currentPage={postPage}
                  totalPages={Math.ceil(communityPosts.length / ADMIN_PAGE_SIZE)}
                  totalItems={communityPosts.length}
                  pageSize={ADMIN_PAGE_SIZE}
                  onPageChange={setPostPage}
                />
              </div>
            </Card>
          </div>
        )}

        {/* ANNOUNCEMENTS TAB */}
        {t === 'Announcements' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center bg-white/80 dark:bg-transparent p-4 rounded-2xl border border-slate-200/80">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Website Announcements</h3>
                <p className="text-xs text-slate-500">Highlighted banner announcements displayed prominently at the top of the public website</p>
              </div>
              <Btn onClick={() => setShowCreateAnnouncement(!showCreateAnnouncement)} className="!text-xs !min-h-9 shadow-xs">
                <Megaphone size={14} className="mr-1.5" />
                + Create Announcement
              </Btn>
            </div>

            {showCreateAnnouncement && (
              <Card className="p-5 pm-glass-card bg-white/85 backdrop-blur-xl border border-white/90 shadow-sm text-[#0e1b33]">
                <form onSubmit={handleCreateAnnouncement} className="space-y-4">
                  <div className="flex items-center justify-between border-b border-black/8 pb-2">
                    <h4 className="font-bold text-xs uppercase tracking-wider text-[#16171D]">New Website Announcement</h4>
                    <span className="text-[11px] text-[#7D756C]">Visible to all visitors in the announcement banner modal</span>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-[#5D574F] block mb-1">Headline</label>
                    <input
                      value={annTitle}
                      onChange={e=>setAnnTitle(e.target.value)}
                      placeholder="e.g. Smart India Hackathon registrations live!"
                      className="w-full rounded-xl border border-black/10 p-2.5 text-xs outline-none focus:border-[#C5A059] bg-white/80 text-[#16171D]"
                      required
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-[#5D574F] block mb-1">Announcement Message</label>
                    <textarea
                      rows={2}
                      value={annMessage}
                      onChange={e=>setAnnMessage(e.target.value)}
                      placeholder="Detailed update or instructions for students..."
                      className="w-full rounded-xl border border-black/10 p-2.5 text-xs outline-none focus:border-[#C5A059] bg-white/80 text-[#16171D]"
                      required
                    />
                  </div>

                  {/* Banner Image Upload & Preview */}
                  <div>
                    <label className="text-xs font-semibold text-[#5D574F] block mb-1">Banner Image (Optional)</label>
                    {annImageUrl ? (
                      <div className="space-y-2">
                        <div className="relative rounded-2xl overflow-hidden border border-black/10 aspect-[16/9] max-h-48 bg-stone-100">
                          <img src={annImageUrl} alt="Announcement banner preview" className="w-full h-full object-cover" />
                          <button
                            type="button"
                            onClick={() => setAnnImageUrl('')}
                            className="absolute top-2.5 right-2.5 p-1.5 rounded-full bg-black/70 text-white hover:bg-black/90 transition shadow-sm"
                            title="Remove image"
                          >
                            <X size={14} />
                          </button>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] text-emerald-700 font-medium">✓ Image uploaded to storage</span>
                          <label className="inline-flex items-center gap-1 text-xs font-semibold text-[#C5A059] hover:text-[#DFB76C] cursor-pointer">
                            <Upload size={12} />
                            <span>Replace image</span>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={handleAnnImageUpload}
                              className="hidden"
                              disabled={uploadingAnnImage}
                            />
                          </label>
                        </div>
                      </div>
                    ) : (
                      <label className="flex flex-col items-center justify-center h-28 rounded-2xl border-2 border-dashed border-black/15 bg-white/50 p-4 text-center cursor-pointer hover:bg-white hover:border-[#C5A059]/50 transition">
                        <Upload size={22} className="text-[#C5A059] mb-1.5" />
                        <span className="text-xs font-semibold text-[#2D2A26]">
                          {uploadingAnnImage ? 'Uploading image...' : 'Click or drop to upload banner image (16:9 ratio)'}
                        </span>
                        <span className="text-[10px] text-[#8C827A] mt-0.5">PNG, JPG, WebP up to 5MB</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleAnnImageUpload}
                          className="hidden"
                          disabled={uploadingAnnImage}
                        />
                      </label>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-semibold text-[#5D574F] block mb-1">Destination Link (Optional)</label>
                      <input
                        type="url"
                        value={annCtaLink}
                        onChange={e=>setAnnCtaLink(e.target.value)}
                        placeholder="https://... or /opportunities"
                        className="w-full rounded-xl border border-black/10 p-2.5 text-xs outline-none focus:border-[#C5A059] bg-white/80 text-[#16171D]"
                      />
                      <span className="text-[10px] text-[#8C827A] mt-0.5 block">Clicking the banner image or CTA button will navigate here</span>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-[#5D574F] block mb-1">CTA Button Text</label>
                      <input
                        value={annCtaText}
                        onChange={e=>setAnnCtaText(e.target.value)}
                        placeholder="e.g. Learn More / Apply"
                        className="w-full rounded-xl border border-black/10 p-2.5 text-xs outline-none focus:border-[#C5A059] bg-white/80 text-[#16171D]"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-2 border-t border-black/8">
                    <Btn v="outline" onClick={() => setShowCreateAnnouncement(false)} className="!text-xs !rounded-full !px-4">Cancel</Btn>
                    <Btn type="submit" disabled={uploadingAnnImage} className="!text-xs !rounded-full !px-5">
                      Publish Announcement
                    </Btn>
                  </div>
                </form>
              </Card>
            )}

            <Card className="overflow-hidden bg-white dark:bg-transparent border border-slate-200/80 dark:border-white/10">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[650px] text-left text-xs">
                  <thead className="bg-slate-50/80 dark:bg-white/[0.03] text-slate-500 font-bold uppercase tracking-wider border-b border-slate-200/70 dark:border-white/10">
                    <tr>
                      <th className="px-4 py-3">Banner</th>
                      <th className="px-4 py-3">Headline</th>
                      <th className="px-4 py-3">Message</th>
                      <th className="px-4 py-3">Destination Link</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {announcements.map((a) => (
                      <tr key={a.id} className="hover:bg-slate-50/60 dark:hover:bg-white/[0.03] transition">
                        <td className="px-4 py-3">
                          {a.imageUrl ? (
                            <div className="w-16 h-10 rounded-lg overflow-hidden border border-slate-200 bg-slate-100/80 dark:bg-white/[0.06] shrink-0">
                              <img src={a.imageUrl} alt={a.title} className="w-full h-full object-cover" />
                            </div>
                          ) : (
                            <span className="inline-block text-[10px] text-slate-400 font-medium px-2 py-1 rounded bg-slate-100/80 dark:bg-white/[0.06]">
                              No image
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 font-bold text-slate-900 max-w-[180px] truncate">{a.title}</td>
                        <td className="px-4 py-3.5 text-slate-600 max-w-[220px] truncate">{a.message}</td>
                        <td className="px-4 py-3.5 text-slate-500 max-w-[140px] truncate">
                          {a.ctaLink ? (
                            <a href={a.ctaLink} target="_blank" rel="noreferrer" className="text-sky-600 hover:underline inline-flex items-center gap-1">
                              <span>Link</span>
                              <ExternalLink size={10} />
                            </a>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border capitalize ${
                            a.status === 'published' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-50/80 dark:bg-white/[0.03] text-slate-600 border-slate-200'
                          }`}>
                            {a.status}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <Btn v="danger" onClick={() => handleDeleteAnnouncement(a.id)} className="!py-1 !px-2.5 !text-[11px] !min-h-7">Delete</Btn>
                        </td>
                      </tr>
                    ))}
                    {announcements.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-slate-400">No announcements published yet.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        )}

        {/* NOTIFICATIONS TAB */}
        {t === 'Notifications' && (
          <div className="space-y-4">
            {!showCreateNotif && (
              <Btn type="button" onClick={() => setShowCreateNotif(true)}>
                <Send size={16} /> Send notification
              </Btn>
            )}
            {showCreateNotif && (
              <Card className="p-5 pm-glass-card bg-white/85 backdrop-blur-xl border border-white/90 shadow-sm text-[#0e1b33]">
                <form onSubmit={handleSendAdminNotification} className="space-y-4">
                  <div className="border-b border-black/8 pb-2">
                    <h4 className="font-bold text-base">Compose notification</h4>
                    <p className="text-xs mt-1">Sends to the inbox and triggers push alerts on subscribed devices when Web Push is configured.</p>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-[#5D574F] block mb-1">Notification Title</label>
                    <input
                      value={notifTitle}
                      onChange={e=>setNotifTitle(e.target.value)}
                      placeholder="e.g. New Hackathon Announced / Submission Review Update"
                      className="w-full rounded-xl border border-black/10 p-2.5 text-xs outline-none focus:border-[#C5A059] bg-white/80 text-[#16171D]"
                      required
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-semibold text-[#5D574F] block mb-1">Target Audience</label>
                      <select
                        value={notifTarget}
                        onChange={e => {
                          setNotifTargetUserId('');
                          setNotifTarget(e.target.value as typeof notifTarget);
                        }}
                        className="w-full rounded-xl border border-black/10 p-2.5 text-xs outline-none focus:border-[#C5A059] bg-white/80 text-[#16171D]"
                      >
                        <option value="self">Only me (test)</option>
                        <option value="everyone">Everyone (All registered users)</option>
                        <option value="user">Specific User</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-[#5D574F] block mb-1">Notification Category / Type</label>
                      <select
                        value={notifType}
                        onChange={(e: any) => setNotifType(e.target.value)}
                        className="w-full rounded-xl border border-black/10 p-2.5 text-xs outline-none focus:border-[#C5A059] bg-white/80 text-[#16171D]"
                      >
                        <option value="system">System Notice</option>
                        <option value="opportunity">Opportunity Update</option>
                        <option value="announcement">Announcement</option>
                        <option value="offer">Special Offer / Reward</option>
                        <option value="reminder">Reminder</option>
                      </select>
                    </div>
                  </div>

                  {notifTarget === 'user' && (
                    <RecipientPicker users={usersList} value={notifTargetUserId} onChange={setNotifTargetUserId} />
                  )}

                  <div>
                    <label className="text-xs font-semibold text-[#5D574F] block mb-1">Message Body</label>
                    <textarea
                      rows={3}
                      value={notifMessage}
                      onChange={e=>setNotifMessage(e.target.value)}
                      placeholder="Write your notification message here..."
                      className="w-full rounded-xl border border-black/10 p-2.5 text-xs outline-none focus:border-[#C5A059] bg-white/80 text-[#16171D]"
                      required
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-[#5D574F] block mb-1">Destination URL (Optional)</label>
                    <input
                      value={notifLink}
                      onChange={e=>setNotifLink(e.target.value)}
                      placeholder="e.g. /opportunities or /profile?tab=My+Submissions or https://example.com"
                      className="w-full rounded-xl border border-black/10 p-2.5 text-xs outline-none focus:border-[#C5A059] bg-white/80 text-[#16171D]"
                    />
                    <span className="text-[10px] text-[#8C827A] mt-0.5 block">When the user clicks the notification in their bell, they will be navigated here</span>
                  </div>

                  <div className="flex justify-end gap-2 pt-2 border-t border-black/8">
                    <Btn type="button" disabled={sendingNotif} v="outline" onClick={() => { setNotifTarget('self'); setNotifTargetUserId(''); setShowCreateNotif(false); }} className="!text-xs !rounded-full !px-4">Cancel</Btn>
                    <Btn type="submit" disabled={sendingNotif} className="!text-xs !rounded-full !px-5 inline-flex items-center gap-1.5">
                      <Send size={13} />
                      <span>{sendingNotif ? 'Sending…' : notifTarget === 'self' ? 'Send test' : notifTarget === 'everyone' ? 'Send to everyone' : 'Send notification'}</span>
                    </Btn>
                  </div>
                </form>
              </Card>
            )}

            <Card className="overflow-hidden bg-white dark:bg-transparent border border-slate-200/80 dark:border-white/10">
              <div className="border-b border-slate-200/70 dark:border-white/10 p-4 font-bold text-sm text-slate-900 dark:text-white flex justify-between items-center">
                <span>Sent Notifications History</span>
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{adminNotifications.length} logged</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px] text-left text-xs">
                  <thead className="bg-slate-50/80 dark:bg-white/[0.03] text-slate-500 font-bold uppercase tracking-wider border-b border-slate-200/70 dark:border-white/10">
                    <tr>
                      <th className="px-4 py-3">Title &amp; Message</th>
                      <th className="px-4 py-3">Recipients</th>
                      <th className="px-4 py-3">Type</th>
                      <th className="px-4 py-3">Destination Link</th>
                      <th className="px-4 py-3 text-right">Date Sent</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {paginateItems(adminNotifications, notifPage, ADMIN_PAGE_SIZE).map((n) => (
                      <tr key={n.id} className="hover:bg-slate-50/60 dark:hover:bg-white/[0.03] transition">
                        <td className="px-4 py-3.5 max-w-[280px]">
                          <div className="font-bold text-slate-900 dark:text-white truncate">{n.title}</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">{n.message}</div>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                            n.recipientsCount > 1
                              ? 'bg-purple-50 text-purple-700 border-purple-200'
                              : 'bg-sky-50 text-sky-700 border-sky-200'
                          }`}>
                            {n.targetDescription}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="capitalize px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100/80 dark:bg-white/[0.06] text-slate-700 border border-slate-200">
                            {n.type}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-slate-500 max-w-[160px] truncate">
                          {n.link ? (
                            <span className="font-mono text-[11px] text-slate-600 bg-slate-100/80 dark:bg-white/[0.06] px-1.5 py-0.5 rounded">
                              {n.link}
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-right text-slate-400 whitespace-nowrap">
                          {new Date(n.createdAt).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </td>
                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleDeleteNotification(n.id, n.title)}
                            disabled={deletingNotifId === n.id}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-rose-600 hover:text-rose-700 hover:bg-rose-50 border border-rose-200/60 transition disabled:opacity-50"
                            title="Delete notification"
                          >
                            <Trash2 size={13} className={deletingNotifId === n.id ? 'animate-spin' : ''} />
                            <span>{deletingNotifId === n.id ? 'Deleting...' : 'Delete'}</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                    {adminNotifications.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                          <div className="flex flex-col items-center justify-center">
                            <div className="grid h-10 w-10 place-items-center rounded-full bg-slate-100/80 dark:bg-white/[0.06] text-slate-400 mb-2">
                              <Inbox size={20} className="opacity-60" />
                            </div>
                            <p className="text-xs font-bold text-slate-700">No notifications sent yet</p>
                            <p className="text-[11px] text-slate-400 mt-0.5">Click '+ Compose Notification' above to broadcast a notification.</p>
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div className="px-4 pb-4">
                <Pagination
                  currentPage={notifPage}
                  totalPages={Math.ceil(adminNotifications.length / ADMIN_PAGE_SIZE)}
                  totalItems={adminNotifications.length}
                  pageSize={ADMIN_PAGE_SIZE}
                  onPageChange={setNotifPage}
                />
              </div>
            </Card>
          </div>
        )}

        {/* USERS & PIXELS TAB */}
        {t === 'Users & Pixels' && (
          <div className="space-y-4">
                      <Card className="overflow-hidden bg-white dark:bg-transparent border border-slate-200/80 dark:border-white/10">
              <div className="border-b border-slate-100 dark:border-white/10 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(['all', 'active', 'suspended', 'admin'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setUserStatusFilter(f)}
                      className={`px-3 py-1 rounded-full text-xs font-semibold capitalize transition cursor-pointer ${
                        userStatusFilter === f
                          ? 'bg-sky-500/15 text-sky-600 dark:bg-sky-400/15 dark:text-sky-400 ring-1 ring-sky-500/30'
                          : 'bg-white dark:bg-transparent text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10 hover:border-slate-300'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
                <div className="relative w-full sm:w-64">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search users..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.04] text-xs text-slate-900 dark:text-white outline-none focus:border-sky-400"
                  />
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[650px] text-left text-xs">
                  <thead className="bg-slate-50/80 dark:bg-white/[0.03] text-slate-500 font-bold uppercase tracking-wider border-b border-slate-200/70 dark:border-white/10">
                    <tr>
                      <th className="px-4 py-3">User</th>
                      <th className="px-4 py-3">Email</th>
                      <th className="px-4 py-3">Role</th>
                      <th className="px-4 py-3">Pixels</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Pixel &amp; Account Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {paginateItems(filteredUserRows, userPage, ADMIN_PAGE_SIZE).map((u) => (
                      <tr key={u.id} className="hover:bg-slate-50/60 dark:hover:bg-white/[0.03] transition">
                        <td className="px-4 py-3.5 font-bold text-slate-900 dark:text-white flex items-center gap-2">
                          <Avatar name={u.displayName} photoURL={u.photoURL} size={28} />
                          <span>{u.displayName}</span>
                        </td>
                        <td className="px-4 py-3.5 text-slate-600">{u.email}</td>
                        <td className="px-4 py-3.5">
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border capitalize ${u.role === 'admin' ? 'bg-sky-50 text-sky-700 border-sky-200' : 'bg-slate-50/80 dark:bg-white/[0.03] text-slate-700 border-slate-200'}`}>
                            {u.role}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 font-extrabold text-sky-600">{u.pixels || 0}</td>
                        <td className="px-4 py-3.5">
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border capitalize ${u.status === 'suspended' ? 'bg-rose-50 text-rose-700 border-rose-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200'}`}>
                            {u.status || 'active'}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right space-x-2">
                          <Btn v="outline" onClick={() => setSelectedUserForPixel(u)} className="!py-1 !px-2.5 !text-[11px] !min-h-7">
                            <Coins size={12} className="mr-1 text-amber-500" /> Adjust Pixels
                          </Btn>
                          <Btn
                            v={u.status === 'suspended' ? 'outline' : 'danger'}
                            onClick={() => handleToggleUserSuspension(u)}
                            className="!py-1 !px-2.5 !text-[11px] !min-h-7"
                          >
                            {u.status === 'suspended' ? 'Reactivate' : 'Suspend'}
                          </Btn>
                        </td>
                      </tr>
                    ))}
                    {filteredUserRows.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-slate-400">No users found in database.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div className="px-4 pb-4">
                <Pagination
                  currentPage={userPage}
                  totalPages={Math.ceil(filteredUserRows.length / ADMIN_PAGE_SIZE)}
                  totalItems={filteredUserRows.length}
                  pageSize={ADMIN_PAGE_SIZE}
                  onPageChange={setUserPage}
                />
              </div>
            </Card>

            {/* Pixel Adjustment Modal Dialog */}
            {selectedUserForPixel && (
              <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md flex items-center justify-center p-4">
                <Card className="max-w-md w-full p-6 space-y-4 shadow-2xl pm-glass-card bg-white/85 backdrop-blur-xl border border-white/90 shadow-sm text-[#0e1b33]">
                  <div className="flex items-center justify-between border-b border-black/8 pb-3">
                    <h3 className="font-['Outfit',sans-serif] font-bold text-sm text-[#16171D]">Adjust Pixels for {selectedUserForPixel.displayName}</h3>
                    <button onClick={() => setSelectedUserForPixel(null)} className="text-[#8C827A] hover:text-[#16171D] font-bold text-base cursor-pointer">×</button>
                  </div>
                  <div>
                    <p className="text-xs text-[#7D756C]">Current Balance: <b className="text-[#C5A059] font-bold">{selectedUserForPixel.pixels || 0} Pixels</b></p>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[#2D2A26] block mb-1">Amount (+ to grant, - to deduct)</label>
                    <input
                      type="number"
                      value={pixelAmount}
                      onChange={e => setPixelAmount(Number(e.target.value))}
                      className="w-full rounded-xl border border-black/10 bg-white/80 p-2.5 text-xs outline-none focus:border-[#C5A059] text-[#16171D]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[#2D2A26] block mb-1">Reason for Adjustment</label>
                    <input
                      value={pixelReason}
                      onChange={e => setPixelReason(e.target.value)}
                      placeholder="e.g. Hackathon winner bonus / Community moderation"
                      className="w-full rounded-xl border border-black/10 bg-white/80 p-2.5 text-xs outline-none focus:border-[#C5A059] text-[#16171D]"
                    />
                  </div>
                  <div className="flex justify-end gap-2 pt-2 border-t border-black/8">
                    <Btn v="outline" onClick={() => setSelectedUserForPixel(null)} className="!text-xs !rounded-full !px-4">Cancel</Btn>
                    <Btn onClick={handleAdjustPixelSubmit} disabled={adjustingPixel} className="!text-xs !rounded-full !px-5">
                      {adjustingPixel ? 'Recording...' : 'Record Transaction'}
                    </Btn>
                  </div>
                </Card>
              </div>
            )}
          </div>
        )}

        {/* REWARD CONFIGURATION TAB */}
        {/* PIXEL HISTORY TAB */}
        {t === 'Pixel History' && (() => {
          const userMap = new Map(usersList.map((u) => [u.id, u]));
          const qPx = pixelSearch.trim().toLowerCase();
          const filteredPx = pixelTransactions.filter((tx) => {
            if (pixelTypeFilter === 'earned' && tx.type !== 'earned' && !(tx.amount > 0)) return false;
            if (pixelTypeFilter === 'deducted' && tx.type !== 'deducted' && !(tx.amount < 0)) return false;
            if (qPx) {
              const u = userMap.get(tx.userId);
              return [tx.userId, u?.displayName, u?.email, tx.action, tx.reason, tx.type, tx.amount]
                .filter((v) => v !== undefined && v !== null)
                .some((v) => String(v).toLowerCase().includes(qPx));
            }
            return true;
          });
          const totalPxPages = Math.ceil(filteredPx.length / ADMIN_PAGE_SIZE);
          const pagedPx = paginateItems(filteredPx, pixelPage, ADMIN_PAGE_SIZE);
          return (
            <div className="space-y-4">
              <p className="text-sm">Latest 500 transactions. Dashboard totals include the full ledger.</p>
              <Card className="overflow-hidden bg-white dark:bg-transparent border border-slate-200/80 dark:border-white/10">
                <div className="border-b border-slate-100 dark:border-white/10 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(['all', 'earned', 'deducted'] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setPixelTypeFilter(f)}
                        className={`px-3 py-1 rounded-full text-xs font-semibold capitalize transition cursor-pointer ${
                          pixelTypeFilter === f
                            ? 'bg-sky-500/15 text-sky-600 dark:bg-sky-400/15 dark:text-sky-400 ring-1 ring-sky-500/30'
                            : 'bg-white dark:bg-transparent text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10 hover:border-slate-300'
                        }`}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                  <div className="relative w-full sm:w-64">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={pixelSearch}
                      onChange={(e) => setPixelSearch(e.target.value)}
                      placeholder="Search user ID or reason..."
                      className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.04] text-xs text-slate-900 dark:text-white outline-none focus:border-sky-400"
                    />
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[650px] text-left text-xs">
                    <thead className="bg-slate-50/80 dark:bg-white/[0.03] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider border-b border-slate-100 dark:border-white/10">
                      <tr>
                        <th className="px-4 py-3">Date</th>
                        <th className="px-4 py-3">User ID</th>
                        <th className="px-4 py-3">Type</th>
                        <th className="px-4 py-3">Amount</th>
                        <th className="px-4 py-3">Reason</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-white/10">
                      {pagedPx.map((tx) => {
                        const u = userMap.get(tx.userId);
                        return (
                        <tr key={tx.id} className="hover:bg-slate-50/60 dark:hover:bg-white/[0.03] transition">
                          <td className="px-4 py-3 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            {new Date(tx.createdAt).toLocaleString()}
                          </td>
                          <td className="px-4 py-3 max-w-[200px]">
                            <div className="font-semibold text-slate-900 dark:text-white truncate">{u?.displayName || 'Unknown User'}</div>
                            {u?.email && <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{u.email}</div>}
                            <div className="font-mono text-[10px] text-slate-400 dark:text-slate-500 truncate">{tx.userId}</div>
                          </td>
                          <td className="px-4 py-3">
                            <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border capitalize ${
                              tx.amount >= 0
                                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                                : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20'
                            }`}>
                              {tx.type || (tx.amount >= 0 ? 'earned' : 'deducted')}
                            </span>
                          </td>
                          <td className={`px-4 py-3 font-extrabold tabular-nums ${tx.amount >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                            {tx.amount >= 0 ? `+${tx.amount}` : tx.amount}
                          </td>
                          <td className="px-4 py-3 text-slate-600 dark:text-slate-300 max-w-[260px] truncate">
                            {tx.reason || '-'}
                          </td>
                        </tr>
                        );
                      })}
                      {filteredPx.length === 0 && (
                        <tr>
                          <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                            No pixel transactions found.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
                <div className="px-4 pb-4">
                  <Pagination
                    currentPage={pixelPage}
                    totalPages={totalPxPages}
                    totalItems={filteredPx.length}
                    pageSize={ADMIN_PAGE_SIZE}
                    onPageChange={setPixelPage}
                  />
                </div>
              </Card>
            </div>
          );
        })()}

        {t === 'Reward Config' && (
          <div className="space-y-4">
            <Card className="p-6 bg-white dark:bg-transparent border border-slate-200/80 dark:border-white/10">
              <form onSubmit={handleSaveRewardConfig} className="space-y-4 max-w-lg">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">Share Opportunity</label>
                    <input
                      type="number"
                      value={rewardConfig.shareOpportunity}
                      onChange={e => setRewardConfig({...rewardConfig, shareOpportunity: Number(e.target.value)})}
                      className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0F1E36] p-2.5 text-xs outline-none focus:border-sky-400 text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">Submit Opportunity</label>
                    <input
                      type="number"
                      value={rewardConfig.submitOpportunity}
                      onChange={e => setRewardConfig({...rewardConfig, submitOpportunity: Number(e.target.value)})}
                      className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0F1E36] p-2.5 text-xs outline-none focus:border-sky-400 text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">Approved Opportunity</label>
                    <input
                      type="number"
                      value={rewardConfig.approvedOpportunity}
                      onChange={e => setRewardConfig({...rewardConfig, approvedOpportunity: Number(e.target.value)})}
                      className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0F1E36] p-2.5 text-xs outline-none focus:border-sky-400 text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">Referral Signup</label>
                    <input
                      type="number"
                      min={1} step={1} required
                      value={rewardConfig.referralSignup}
                      onChange={e => setRewardConfig({...rewardConfig, referralSignup: Number(e.target.value)})}
                      className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0F1E36] p-2.5 text-xs outline-none focus:border-sky-400 text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">Valid Report</label>
                    <input
                      type="number"
                      value={rewardConfig.validReport}
                      onChange={e => setRewardConfig({...rewardConfig, validReport: Number(e.target.value)})}
                      className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0F1E36] p-2.5 text-xs outline-none focus:border-sky-400 text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">Daily Activity Bonus</label>
                    <input
                      type="number"
                      value={rewardConfig.dailyActivity}
                      onChange={e => setRewardConfig({...rewardConfig, dailyActivity: Number(e.target.value)})}
                      className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0F1E36] p-2.5 text-xs outline-none focus:border-sky-400 text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
                <div className="pt-2">
                  <Btn type="submit" disabled={savingConfig} className="!text-xs !rounded-full !px-5">
                    {savingConfig ? 'Saving...' : 'Save Configuration'}
                  </Btn>
                </div>
              </form>
            </Card>
          </div>
        )}

        {/* AUDIT LOGS TAB */}
        {t === 'Audit Logs' && (
          <div className="space-y-4">

            <Card className="overflow-hidden bg-white dark:bg-transparent border border-slate-200/80 dark:border-white/10">
              <div className="border-b border-slate-100 dark:border-white/10 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(['all', 'opportunity', 'user', 'report', 'post', 'announcement'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setLogTargetFilter(f)}
                      className={`px-3 py-1 rounded-full text-xs font-semibold capitalize transition cursor-pointer ${
                        logTargetFilter === f
                          ? 'bg-sky-500/15 text-sky-600 dark:bg-sky-400/15 dark:text-sky-400 ring-1 ring-sky-500/30'
                          : 'bg-white dark:bg-transparent text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10 hover:border-slate-300'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
                <div className="relative w-full sm:w-64">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={logSearch}
                    onChange={(e) => setLogSearch(e.target.value)}
                    placeholder="Search audit logs..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.04] text-xs text-slate-900 dark:text-white outline-none focus:border-sky-400"
                  />
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[650px] text-left text-xs">
                  <thead className="bg-black/[0.02] dark:bg-white/[0.03] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider border-b border-black/8 dark:border-white/10">
                    <tr>
                      <th className="px-4 py-3">Timestamp</th>
                      <th className="px-4 py-3">Admin</th>
                      <th className="px-4 py-3">Action</th>
                      <th className="px-4 py-3">Target</th>
                      <th className="px-4 py-3">Reason / Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/6 dark:divide-white/10 font-mono text-[11px]">
                    {(() => {
                      const qLog = logSearch.trim().toLowerCase();
                      const filteredLogs = auditLogs.filter((l) => {
                        if (logTargetFilter !== 'all' && l.targetType !== logTargetFilter) return false;
                        if (qLog) {
                          return [l.adminEmail, l.action, l.targetType, l.reason, l.targetId]
                            .filter(Boolean)
                            .some((v) => String(v).toLowerCase().includes(qLog));
                        }
                        return true;
                      });
                      return paginateItems(filteredLogs, logPage, ADMIN_PAGE_SIZE);
                    })().map((log) => (
                      <tr key={log.id} className="hover:bg-black/[0.02] transition">
                        <td className="px-4 py-3 text-[#7D756C] whitespace-nowrap">
                          {new Date(log.createdAt).toLocaleString()}
                        </td>
                        <td className="px-4 py-3 font-semibold text-[#16171D]">{log.adminEmail}</td>
                        <td className="px-4 py-3 font-bold text-[#C5A059]">{log.action}</td>
                        <td className="px-4 py-3 text-[#5D574F] uppercase text-[10px]">{log.targetType}</td>
                        <td className="px-4 py-3 text-[#7D756C] max-w-[200px] truncate">{log.reason || log.targetId}</td>
                      </tr>
                    ))}
                    {auditLogs.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-4 py-8 text-center text-slate-400 font-sans">
                          No audit entries recorded yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div className="px-4 pb-4">
                <Pagination
                  currentPage={logPage}
                  totalPages={Math.ceil(
                    auditLogs.filter((l) => {
                      if (logTargetFilter !== 'all' && l.targetType !== logTargetFilter) return false;
                      if (logSearch.trim()) {
                        return [l.adminEmail, l.action, l.targetType, l.reason, l.targetId]
                          .filter(Boolean)
                          .some((v) => String(v).toLowerCase().includes(logSearch.trim().toLowerCase()));
                      }
                      return true;
                    }).length / ADMIN_PAGE_SIZE
                  )}
                  totalItems={
                    auditLogs.filter((l) => {
                      if (logTargetFilter !== 'all' && l.targetType !== logTargetFilter) return false;
                      if (logSearch.trim()) {
                        return [l.adminEmail, l.action, l.targetType, l.reason, l.targetId]
                          .filter(Boolean)
                          .some((v) => String(v).toLowerCase().includes(logSearch.trim().toLowerCase()));
                      }
                      return true;
                    }).length
                  }
                  pageSize={ADMIN_PAGE_SIZE}
                  onPageChange={setLogPage}
                />
              </div>
            </Card>
          </div>
        )}
      </section>

      {/* Submission Detail Inspection Modal */}
      <SubmissionDetailModal
        submission={selectedSubmissionForDetails}
        isOpen={!!selectedSubmissionForDetails}
        onClose={() => setSelectedSubmissionForDetails(null)}
        isAdmin
        onApprove={(id) => handleUpdateStatus(id, 'published')}
        onReject={(id, reason) => handleUpdateStatus(id, 'rejected', reason)}
      />

      {/* Admin Rejection Reason Modal */}
      {rejectingSubmissionId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200/70 dark:border-white/10 pb-3">
              <h3 className="font-bold text-sm text-slate-900">Reject Opportunity Submission</h3>
              <button
                onClick={() => setRejectingSubmissionId(null)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-md"
              >
                <X size={16} />
              </button>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              You can optionally provide a reason or reviewer feedback for the submitter. This will be visible on their profile and sent via notification.
            </p>
            <div>
              <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block mb-1">
                Rejection Reason (Optional)
              </label>
              <textarea
                value={rejectionModalReason}
                onChange={(e) => setRejectionModalReason(e.target.value)}
                placeholder="e.g. Official application URL is unreachable or opportunity is outside our tech scope..."
                rows={3}
                className="w-full rounded-xl border border-slate-200 p-3 text-xs outline-none focus:border-rose-400 focus:ring-1 focus:ring-rose-400"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200/70 dark:border-white/10">
              <button
                onClick={() => setRejectingSubmissionId(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50/80 dark:bg-white/[0.03] text-xs font-semibold text-slate-700 transition"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  const id = rejectingSubmissionId;
                  const reason = rejectionModalReason.trim();
                  setRejectingSubmissionId(null);
                  await handleUpdateStatus(id, 'rejected', reason);
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition shadow-xs"
              >
                Confirm Rejection
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={confirmDialog.isOpen}
        title={confirmDialog.title}
        message={confirmDialog.message}
        confirmLabel={confirmDialog.confirmLabel}
        variant={confirmDialog.variant}
        onConfirm={confirmDialog.onConfirm}
        onCancel={() => setConfirmDialog((prev) => ({ ...prev, isOpen: false }))}
      />
    </main>
  );
}
