import React, { useState, useEffect, useRef } from 'react';
import { CheckCircle2, Circle, Trash2, Clock, Loader2, Repeat, CloudOff, Flame, Timer, ListChecks, ArrowUpRight, AlarmClock } from '../../components/icons';
import { snoozeOptions } from '../../utils/snooze';
import FocusTimerDialog from '../../components/FocusTimerDialog';
import CalendarMenu from '../../components/CalendarMenu';
import { getRelativeTime, formatDueIst } from '../../utils/date';
import { feedback } from '../../feedback/feedback';
import ConfirmDeleteDialog from '../../components/ConfirmDeleteDialog';
import EditReminderDialog from '../../components/EditReminderDialog';
import { sameTask } from '../../utils/taskEquality';
import { formatLeft } from '../dashboard/NextDeadline';
import { useI18n } from '../../i18n/index.jsx';

const getDynamicColor = (text) => {
  if (!text) return 'text-slate-600 bg-slate-100 border-slate-200';
  const colors = [
    'text-teal-700 bg-teal-50 border-teal-200',
    'text-amber-700 bg-amber-50 border-amber-200',
    'text-fuchsia-700 bg-fuchsia-50 border-fuchsia-200',
    'text-emerald-700 bg-emerald-50 border-emerald-200',
    'text-rose-700 bg-rose-50 border-rose-200',
  ];
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = text.charCodeAt(i) + ((hash << 5) - hash);
  }
  return colors[Math.abs(hash) % colors.length];
};

export const getCategoryStyle = (category) => {
  if (!category) return 'text-slate-600 bg-slate-100 border-slate-200';
  switch (category.toLowerCase()) {
    case 'exam / quiz': return 'text-rose-700 bg-rose-50 border-rose-200';
    case 'project': return 'text-blue-700 bg-blue-50 border-blue-200';
    case 'assignment': return 'text-indigo-700 bg-indigo-50 border-indigo-200';
    case 'placement / internship': return 'text-purple-700 bg-purple-50 border-purple-200';
    case 'extracurricular': return 'text-orange-700 bg-orange-50 border-orange-200';
    case 'personal': return 'text-cyan-700 bg-cyan-50 border-cyan-200';
    default: return getDynamicColor(category);
  }
};

/** Card colour (Studio look): lavender, lime, ink or white, steady per category so lists read at a glance. */
const TONES = ['lav', 'lime', 'ink', 'grey'];
export const toneFor = (category) => {
  switch (String(category || '').toLowerCase()) {
    case 'assignment': return 'lav';
    case 'project': return 'lime';
    case 'exam / quiz': return 'ink';
    case 'placement / internship': return 'lav';
    case 'extracurricular': return 'lime';
    case 'personal': return 'grey';
    case '': return 'grey';
    default: {
      let hash = 0;
      for (const ch of String(category)) hash = ch.charCodeAt(0) + ((hash << 5) - hash);
      return TONES[Math.abs(hash) % TONES.length];
    }
  }
};

function TaskCard({ task, onToggle, onDelete, onEdit, onSnooze, isPrevious }) {
  const { t } = useI18n();
  const [showConfirm, setShowConfirm] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [showFocus, setShowFocus] = useState(false);
  const [swipe, setSwipe] = useState(0);
  const drag = useRef(null);
  const [localStatus, setLocalStatus] = useState(task.status);
  const [isUpdating, setIsUpdating] = useState(false);
  const [justChecked, setJustChecked] = useState(false);
  const [showSnooze, setShowSnooze] = useState(false);
  const snoozeRef = useRef(null);

  useEffect(() => {
    setLocalStatus(task.status);
  }, [task.status]);

  // Tap: the check animates and the sound / vibration fire at once; the list updates a beat later
  // (the change itself is saved locally first, so this works with no connection).
  const handleStatusChange = async (e) => {
    e?.stopPropagation?.();
    if (isUpdating) return;
    const next = localStatus === 'pending' ? 'completed' : 'pending';
    setIsUpdating(true);
    setLocalStatus(next);
    setJustChecked(next === 'completed');
    if (next === 'completed') feedback.completed();
    else feedback.updated();

    await new Promise((r) => setTimeout(r, 380)); // let the checkmark play
    try {
      const result = await onToggle(task);
      setLocalStatus(result?.task?.status ?? next);
    } catch {
      setLocalStatus(task.status); // storage failed: revert
    } finally {
      setIsUpdating(false);
      setJustChecked(false);
    }
  };

  const relativeTimeString = getRelativeTime(task.due_date);
  const isRecurring = task.schedule_type === 'daily' || task.schedule_type === 'weekly';
  const isCompleted = localStatus === 'completed';
  const isOverdue = relativeTimeString.startsWith('Overdue') && !isCompleted;
  const isHighPriority = String(task.priority || '').toLowerCase() === 'high' && !isCompleted;

  // Urgency rail on the left edge: overdue (rose), under an hour (amber), high priority (amber), later today or beyond (accent).
  const msLeft = task.due_date ? new Date(task.due_date).getTime() - Date.now() : null;

  const canSnooze = !!onSnooze && (!task.schedule_type || task.schedule_type === 'once') && !isCompleted && !isPrevious;

  // Close the snooze menu on outside tap or Escape
  useEffect(() => {
    if (!showSnooze) return undefined;
    const away = (e) => { if (!snoozeRef.current?.contains(e.target)) setShowSnooze(false); };
    const esc = (e) => { if (e.key === 'Escape') setShowSnooze(false); };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc); };
  }, [showSnooze]);

  // Touch swipe: right = done (or undo), left = remind me later (one-time reminders) or edit. Mouse and pen use the buttons.
  const swipeHandlers = {
    onPointerDown: (e) => { if (e.pointerType === 'touch') drag.current = { x: e.clientX, y: e.clientY, on: false }; },
    onPointerMove: (e) => {
      const d = drag.current;
      if (!d) return;
      const dx = e.clientX - d.x;
      const dy = e.clientY - d.y;
      if (!d.on && Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 2) d.on = true;
      if (d.on) setSwipe(Math.max(-120, Math.min(120, dx)));
    },
    onPointerUp: () => {
      const d = drag.current;
      drag.current = null;
      const dx = swipe;
      setSwipe(0);
      if (!d?.on) return;
      if (dx > 84 && !isUpdating) handleStatusChange();
      else if (dx < -84 && canSnooze) setShowSnooze(true);
      else if (dx < -84 && onEdit && !isCompleted) setShowEdit(true);
    },
    onPointerCancel: () => { drag.current = null; setSwipe(0); },
  };
  const steps = task.subtasks || [];
  const stepsDone = steps.filter((x) => x.done).length;
  const toggleStep = (id) => onEdit?.(task.id, { subtasks: steps.map((x) => (x.id === id ? { ...x, done: !x.done } : x)) });

  const tone = isCompleted || isPrevious ? 'done' : toneFor(task.category);

  return (
    <>
      <div className="st-swipe">
      {swipe > 20 && <div className="st-swipe-hint st-swipe-hint--done" aria-hidden="true">{isCompleted ? t('Not done') : t('Done')}</div>}
      {swipe < -20 && <div className="st-swipe-hint st-swipe-hint--later" aria-hidden="true">{canSnooze ? t('Later') : t('Edit')}</div>}
      <div
        {...swipeHandlers}
        id={`task-${task.id}`}
        tabIndex={-1}
        style={{ transform: swipe ? `translateX(${swipe}px)` : undefined, transition: swipe ? 'none' : 'transform .2s ease', touchAction: 'pan-y' }}
        className={`rm-card-in st-card st-card-${tone} group focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500`}
      >
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1 pt-1">
            <h3
              data-no-translate
              className={`text-[17px] sm:text-[19px] font-medium leading-snug tracking-tight break-words ${isCompleted ? 'line-through decoration-1 opacity-70' : ''}`}
            >
              {task.title}
            </h3>
            {task.description && (
              <p data-no-translate className="st-sub mt-1 text-[13.5px] leading-snug line-clamp-2">
                {task.description}
              </p>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {/* Done / not done */}
            <button
              aria-label={isCompleted ? 'Mark task as pending' : 'Mark task as completed'}
              aria-pressed={isCompleted}
              onClick={handleStatusChange}
              disabled={isUpdating}
              title={isCompleted ? 'Mark as not done' : 'Mark as done'}
              className="st-round st-round-white h-10 w-10 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              {isUpdating && !isCompleted ? (
                <Loader2 className="animate-spin text-slate-500" size={20} strokeWidth={2.25} />
              ) : isCompleted ? (
                <CheckCircle2 className={`text-emerald-600 ${justChecked ? 'rm-pop' : ''}`} size={22} strokeWidth={2.25} />
              ) : (
                <Circle className="text-slate-400" size={21} strokeWidth={2} />
              )}
            </button>
            {/* Open / edit */}
            {onEdit && !isCompleted && (
              <button
                aria-label={`Edit task: ${task.title}`}
                title="Edit"
                onClick={() => setShowEdit(true)}
                className="st-round st-round-white h-10 w-10 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                <ArrowUpRight size={20} strokeWidth={1.9} />
              </button>
            )}
          </div>
        </div>

        {steps.length > 0 && !isCompleted && onEdit && (
          <ul className="mt-2.5 space-y-1.5">
            {steps.map((x) => (
              <li key={x.id}>
                <label className="flex cursor-pointer items-center gap-2 text-[13.5px] font-medium">
                  <input type="checkbox" checked={!!x.done} onChange={() => toggleStep(x.id)} className="h-4 w-4 shrink-0 rounded accent-[#1c1c1e]" />
                  <span data-no-translate className={x.done ? 'line-through opacity-60' : ''}>{x.text}</span>
                </label>
              </li>
            ))}
          </ul>
        )}

        {/* Tags: outlined pills */}
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          {isOverdue && <span className="st-tag st-tag-solid">{t('Overdue')}</span>}
          {isHighPriority && (
            <span className="st-tag"><Flame size={12} strokeWidth={2.25} aria-hidden="true" /> {t('High priority')}</span>
          )}
          {isRecurring && (
            <span className="st-tag">
              <Repeat size={12} strokeWidth={2.25} aria-hidden="true" />
              {task.schedule_label || (task.schedule_type === 'daily' ? 'Every day' : 'Every week')}
            </span>
          )}
          {task.category && <span className="st-tag">{task.category}</span>}
          {steps.length > 0 && (
            <span className="st-tag"><ListChecks size={12} strokeWidth={2.25} aria-hidden="true" /> {stepsDone}/{steps.length}</span>
          )}
          {task.needsSync && (
            <span className="st-tag" title="Saved on this device. It will upload when you're online.">
              <CloudOff size={12} strokeWidth={2.25} aria-hidden="true" /> Not synced
            </span>
          )}
        </div>

        {/* Time on the left, small actions on the right */}
        <div className="mt-2.5 flex items-center justify-between gap-3">
          <p className="st-sub flex min-w-0 items-center gap-1.5 text-[13px] font-medium">
            {task.due_date && relativeTimeString && (
              <>
                <Clock size={14} strokeWidth={2} className="shrink-0" aria-hidden="true" />
                <span className="min-w-0 truncate" data-no-translate>
                  {formatDueIst(task.due_date)}
                  {msLeft != null && !isCompleted && !isPrevious && (
                    <> · {formatLeft(msLeft)} {msLeft < 0 ? t('late') : t('left')}</>
                  )}
                </span>
              </>
            )}
          </p>
          <div className="st-actions shrink-0">
            {!isCompleted && !isPrevious && (
              <button aria-label={`Focus timer: ${task.title}`} title="Focus timer" onClick={() => setShowFocus(true)} className="focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
                <Timer size={17} strokeWidth={2} />
              </button>
            )}
            {canSnooze && (
              <span ref={snoozeRef} className="relative">
                <button
                  aria-label={`${t('Remind me later')}: ${task.title}`}
                  title={t('Remind me later')}
                  aria-haspopup="menu"
                  aria-expanded={showSnooze}
                  onClick={() => setShowSnooze((v) => !v)}
                  className="focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  <AlarmClock size={17} strokeWidth={2} />
                </button>
                {showSnooze && (
                  <span role="menu" className="st-snooze">
                    {snoozeOptions(Date.now(), task.due_date ? new Date(task.due_date).getTime() : null).map((o) => (
                      <button
                        key={o.id}
                        role="menuitem"
                        type="button"
                        onClick={() => { setShowSnooze(false); onSnooze(task, o.at); }}
                      >
                        {t(o.label)}
                        <small data-no-translate>{o.id === 'plus1d' ? formatDueIst(o.at) : formatDueIst(o.at).replace(/^.*?,\s*/, '')}</small>
                      </button>
                    ))}
                  </span>
                )}
              </span>
            )}
            {!isCompleted && !isPrevious && <CalendarMenu task={task} className="st-cal hidden sm:block" />}
            <button aria-label={`Delete task: ${task.title}`} title="Delete" onClick={() => setShowConfirm(true)} className="focus:outline-none focus-visible:ring-2 focus-visible:ring-red-400">
              <Trash2 size={17} strokeWidth={2} />
            </button>
          </div>
        </div>
      </div>
      </div>

      {showFocus && <FocusTimerDialog task={task} onClose={() => setShowFocus(false)} />}
      {showEdit && <EditReminderDialog task={task} onClose={() => setShowEdit(false)} onSave={onEdit} />}

      {showConfirm && (
        <ConfirmDeleteDialog
          task={task}
          isRecurring={isRecurring}
          onCancel={() => setShowConfirm(false)}
          onConfirm={async () => {
            await onDelete(task);
            setShowConfirm(false);
          }}
        />
      )}
    </>
  );
}

// A card re-renders only when ITS reminder (or a handler) changes, not whenever any reminder in the list does.
export default React.memo(
  TaskCard,
  (prev, next) =>
    prev.onToggle === next.onToggle &&
    prev.onDelete === next.onDelete &&
    prev.onEdit === next.onEdit &&
    prev.onSnooze === next.onSnooze &&
    prev.isPrevious === next.isPrevious &&
    sameTask(prev.task, next.task)
);
