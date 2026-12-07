import { useEffect, useRef, useState } from 'react';
import { Check, Eraser, PenTool, Plus, Save, Trash2, Upload, UserSquare2 } from 'lucide-react';
import { getCopy } from '../lib/i18n';
import type {
  EducationItem,
  ExperienceItem,
  MasterProfile,
} from '../types/document';

interface ProfileVaultViewProps {
  profile: MasterProfile;
  languageCode: string;
  onSaveProfile: (next: MasterProfile) => Promise<void>;
}

const INPUT_CLASS =
  'w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-md text-slate-900 dark:text-slate-100 focus:outline-none focus:border-slate-900 dark:focus:border-slate-400';

export function ProfileVaultView({
  profile,
  languageCode,
  onSaveProfile,
}: ProfileVaultViewProps) {
  const t = getCopy(languageCode);
  const [draft, setDraft] = useState<MasterProfile>(profile);
  const [savedNotice, setSavedNotice] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);

  useEffect(() => {
    setDraft(profile);
  }, [profile]);

  const updateField = <K extends keyof MasterProfile>(key: K, value: MasterProfile[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const handleImageUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'logoDataUrl' | 'signatureDataUrl' | 'photoDataUrl'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string' && reader.result.startsWith('data:image/')) {
        updateField(target, reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    isDrawingRef.current = true;
    canvas.setPointerCapture(e.pointerId);
    const { x, y } = getCanvasPoint(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;
    const { x, y } = getCanvasPoint(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    isDrawingRef.current = false;
    try {
      canvasRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handleClearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
  };

  const handleUseDrawing = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    updateField('signatureDataUrl', canvas.toDataURL('image/png'));
  };

  const addExperience = () => {
    const nextItem: ExperienceItem = {
      id: `exp-${Date.now()}`,
      role: 'Role Title',
      company: 'Apex Demo Corporation',
      location: 'City, Country',
      period: '2024 – Present',
      highlights: 'Delivered measurable improvements across team operations...',
    };
    updateField('experience', [...draft.experience, nextItem]);
  };

  const updateExperience = (id: string, patch: Partial<ExperienceItem>) => {
    updateField(
      'experience',
      draft.experience.map((e) => (e.id === id ? { ...e, ...patch } : e))
    );
  };

  const removeExperience = (id: string) => {
    updateField(
      'experience',
      draft.experience.filter((e) => e.id !== id)
    );
  };

  const addEducation = () => {
    const nextEdu: EducationItem = {
      id: `edu-${Date.now()}`,
      degree: 'Degree / Certification',
      institution: 'Northbridge School of Business (Demo University)',
      period: '2020 – 2024',
      details: 'Honors / Specialization',
    };
    updateField('education', [...draft.education, nextEdu]);
  };

  const updateEducation = (id: string, patch: Partial<EducationItem>) => {
    updateField(
      'education',
      draft.education.map((e) => (e.id === id ? { ...e, ...patch } : e))
    );
  };

  const removeEducation = (id: string) => {
    updateField(
      'education',
      draft.education.filter((e) => e.id !== id)
    );
  };

  const handleSave = async () => {
    await onSaveProfile(draft);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2400);
  };

  return (
    <div className="flex-1 h-full overflow-y-auto bg-slate-50 dark:bg-slate-950">
      <div className="sticky top-0 z-10 h-14 px-6 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-base font-bold text-slate-900 dark:text-slate-100 truncate">
            {t.profile.title}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
            {t.profile.subtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={handleSave}
          className="px-4 py-2 text-xs font-semibold text-white bg-[#0F172A] hover:bg-[#1E293B] dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white rounded-md inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          {savedNotice ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
          <span>{savedNotice ? t.profile.savedToast : t.profile.saveProfile}</span>
        </button>
      </div>

      <div className="max-w-5xl mx-auto p-6 space-y-6">
        {/* 1. Personal Details */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-4">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 pb-2 border-b border-slate-100 dark:border-slate-800">
            {t.profile.personalSection}
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Full Name
              </label>
              <input
                type="text"
                value={draft.fullName}
                onChange={(e) => updateField('fullName', e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Professional Title
              </label>
              <input
                type="text"
                value={draft.professionalTitle}
                onChange={(e) => updateField('professionalTitle', e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Email
              </label>
              <input
                type="email"
                value={draft.email}
                onChange={(e) => updateField('email', e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Phone
              </label>
              <input
                type="text"
                value={draft.phone}
                onChange={(e) => updateField('phone', e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Address
              </label>
              <input
                type="text"
                value={draft.address}
                onChange={(e) => updateField('address', e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                LinkedIn
              </label>
              <input
                type="text"
                value={draft.linkedin}
                onChange={(e) => updateField('linkedin', e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Portfolio / Website
              </label>
              <input
                type="text"
                value={draft.portfolio}
                onChange={(e) => updateField('portfolio', e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Nationality
              </label>
              <input
                type="text"
                value={draft.nationality}
                onChange={(e) => updateField('nationality', e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Work Authorization / Visa Status (MEA &amp; Global)
              </label>
              <input
                type="text"
                value={draft.visaStatus}
                onChange={(e) => updateField('visaStatus', e.target.value)}
                placeholder="e.g., Authorized to Work / Transferable Residency Visa"
                className={INPUT_CLASS}
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Languages
              </label>
              <input
                type="text"
                value={draft.languages}
                onChange={(e) => updateField('languages', e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Executive Summary
              </label>
              <textarea
                rows={3}
                value={draft.summary}
                onChange={(e) => updateField('summary', e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Core Skills (comma-separated)
              </label>
              <textarea
                rows={2}
                value={draft.skills}
                onChange={(e) => updateField('skills', e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Referees (Used automatically in Gov / Public Sector / UN-NGO Standard)
              </label>
              <textarea
                rows={2}
                value={draft.referees}
                onChange={(e) => updateField('referees', e.target.value)}
                placeholder="Name, Title, Organization, Email"
                className={INPUT_CLASS}
              />
            </div>
          </div>
        </section>

        {/* 2. Career History */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {t.profile.experienceSection}
            </h2>
            <button
              type="button"
              onClick={addExperience}
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-900 dark:text-slate-200 hover:underline"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t.profile.addExp}</span>
            </button>
          </div>

          <div className="space-y-4">
            {draft.experience.map((exp) => (
              <div
                key={exp.id}
                className="p-4 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-md space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 flex-1">
                    <input
                      type="text"
                      value={exp.role}
                      onChange={(e) => updateExperience(exp.id, { role: e.target.value })}
                      placeholder="Role / Title"
                      className={INPUT_CLASS}
                    />
                    <input
                      type="text"
                      value={exp.company}
                      onChange={(e) => updateExperience(exp.id, { company: e.target.value })}
                      placeholder="Company"
                      className={INPUT_CLASS}
                    />
                    <input
                      type="text"
                      value={exp.location}
                      onChange={(e) => updateExperience(exp.id, { location: e.target.value })}
                      placeholder="Location"
                      className={INPUT_CLASS}
                    />
                    <input
                      type="text"
                      value={exp.period}
                      onChange={(e) => updateExperience(exp.id, { period: e.target.value })}
                      placeholder="Period"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => removeExperience(exp.id)}
                    className="p-2 text-slate-400 hover:text-red-600 self-start"
                    aria-label="Delete experience"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <textarea
                  rows={3}
                  value={exp.highlights}
                  onChange={(e) => updateExperience(exp.id, { highlights: e.target.value })}
                  placeholder="One achievement bullet per line..."
                  className={INPUT_CLASS}
                />
              </div>
            ))}
          </div>
        </section>

        {/* 3. Education */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {t.profile.educationSection}
            </h2>
            <button
              type="button"
              onClick={addEducation}
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-900 dark:text-slate-200 hover:underline"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t.profile.addEdu}</span>
            </button>
          </div>

          <div className="space-y-3">
            {draft.education.map((edu) => (
              <div
                key={edu.id}
                className="p-4 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-md flex items-start gap-3"
              >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 flex-1">
                  <input
                    type="text"
                    value={edu.degree}
                    onChange={(e) => updateEducation(edu.id, { degree: e.target.value })}
                    placeholder="Degree"
                    className={INPUT_CLASS}
                  />
                  <input
                    type="text"
                    value={edu.institution}
                    onChange={(e) => updateEducation(edu.id, { institution: e.target.value })}
                    placeholder="Institution"
                    className={INPUT_CLASS}
                  />
                  <input
                    type="text"
                    value={edu.period}
                    onChange={(e) => updateEducation(edu.id, { period: e.target.value })}
                    placeholder="Years"
                    className={INPUT_CLASS}
                  />
                  <input
                    type="text"
                    value={edu.details}
                    onChange={(e) => updateEducation(edu.id, { details: e.target.value })}
                    placeholder="GPA / Honors"
                    className={INPUT_CLASS}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => removeEducation(edu.id)}
                  className="p-2 text-slate-400 hover:text-red-600"
                  aria-label="Delete education"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* 4. Company Branding & Letterhead */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-4">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 pb-2 border-b border-slate-100 dark:border-slate-800">
            {t.profile.companySection}
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Company Name
              </label>
              <input
                type="text"
                value={draft.companyName}
                onChange={(e) => updateField('companyName', e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Tagline / Subtitle
              </label>
              <input
                type="text"
                value={draft.companyTagline}
                onChange={(e) => updateField('companyTagline', e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Office Address
              </label>
              <input
                type="text"
                value={draft.companyAddress}
                onChange={(e) => updateField('companyAddress', e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Company Email
              </label>
              <input
                type="email"
                value={draft.companyEmail}
                onChange={(e) => updateField('companyEmail', e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Phone
                </label>
                <input
                  type="text"
                  value={draft.companyPhone}
                  onChange={(e) => updateField('companyPhone', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Website
                </label>
                <input
                  type="text"
                  value={draft.companyWebsite}
                  onChange={(e) => updateField('companyWebsite', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          </div>

          <div className="pt-2 flex flex-wrap items-center gap-4">
            {draft.logoDataUrl && (
              <div className="p-2 border border-slate-200 rounded-md bg-white">
                <img
                  src={draft.logoDataUrl}
                  alt="Company Logo Preview"
                  className="h-12 w-auto max-w-[160px] object-contain"
                />
              </div>
            )}
            <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-md cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>{t.profile.uploadLogo}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/svg+xml"
                onChange={(e) => handleImageUpload(e, 'logoDataUrl')}
                className="hidden"
              />
            </label>
            {draft.logoDataUrl && (
              <button
                type="button"
                onClick={() => updateField('logoDataUrl', '')}
                className="text-xs text-red-600 dark:text-red-400 hover:underline"
              >
                {t.profile.removeLogo}
              </button>
            )}
          </div>
        </section>

        {/* 5. Digital Signature & Optional Corporate Headshot */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-5">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 pb-2 border-b border-slate-100 dark:border-slate-800">
            {t.profile.signatureSection}
          </h2>

          {/* Optional Headshot (MEA / Asia Corporate Standard) */}
          <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              {draft.photoDataUrl && draft.photoDataUrl.startsWith('data:image/') ? (
                <img
                  src={draft.photoDataUrl}
                  alt="Corporate Headshot"
                  className="w-14 h-16 rounded object-cover border border-slate-300"
                />
              ) : (
                <div className="w-14 h-16 rounded bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center text-slate-400">
                  <UserSquare2 className="w-6 h-6" />
                </div>
              )}
              <div>
                <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Optional Corporate Headshot
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 max-w-md">
                  Only rendered on CVs when the Middle East &amp; Asia Corporate standard is selected
                  (automatically omitted for US, UK, and Enterprise ATS standards).
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-md cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{t.profile.uploadPhoto}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg"
                  onChange={(e) => handleImageUpload(e, 'photoDataUrl')}
                  className="hidden"
                />
              </label>
              {draft.photoDataUrl && (
                <button
                  type="button"
                  onClick={() => updateField('photoDataUrl', '')}
                  className="text-xs text-red-600 dark:text-red-400 hover:underline"
                >
                  {t.profile.removePhoto}
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Authorized Signer Name
              </label>
              <input
                type="text"
                value={draft.signerName}
                onChange={(e) => updateField('signerName', e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Authorized Signer Title
              </label>
              <input
                type="text"
                value={draft.signerTitle}
                onChange={(e) => updateField('signerTitle', e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300 inline-flex items-center gap-1.5">
                  <PenTool className="w-3.5 h-3.5 text-slate-700 dark:text-slate-300" />
                  <span>{t.profile.drawSig}</span>
                </span>
                <button
                  type="button"
                  onClick={handleClearCanvas}
                  className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white inline-flex items-center gap-1"
                >
                  <Eraser className="w-3.5 h-3.5" />
                  <span>{t.profile.clearCanvas}</span>
                </button>
              </div>

              <canvas
                ref={canvasRef}
                width={420}
                height={130}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerLeave={handlePointerUp}
                className="w-full h-[130px] bg-white border border-dashed border-slate-300 rounded-md cursor-crosshair touch-none"
              />

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleUseDrawing}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0F172A] hover:bg-[#1E293B] dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white rounded-md"
                >
                  {t.profile.useDrawing}
                </button>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-md cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{t.profile.uploadSig}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg"
                    onChange={(e) => handleImageUpload(e, 'signatureDataUrl')}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  Active Saved Signature
                </span>
                {draft.signatureDataUrl && (
                  <button
                    type="button"
                    onClick={() => updateField('signatureDataUrl', '')}
                    className="text-red-600 dark:text-red-400 hover:underline"
                  >
                    Clear Saved
                  </button>
                )}
              </div>
              <div className="h-[130px] bg-white border border-slate-200 dark:border-slate-700 rounded-md flex items-center justify-center p-4">
                {draft.signatureDataUrl ? (
                  <img
                    src={draft.signatureDataUrl}
                    alt="Saved Digital Signature"
                    className="max-h-24 w-auto object-contain"
                  />
                ) : (
                  <span className="text-xs text-slate-400">
                    Draw on the left pad or upload a transparent PNG signature
                  </span>
                )}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
