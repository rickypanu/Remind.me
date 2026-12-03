import React, { useState, useEffect, useRef } from 'react';
import { CheckCircle2, Circle, Trash2, Pencil, Clock, Loader2, Repeat, CloudOff, Flame, Timer, ListChecks } from '../../components/icons';
import FocusTimerDialog from '../../components/FocusTimerDialog';
import CalendarMenu from '../../components/CalendarMenu';
import { getRelativeTime, formatDueIst } from '../../utils/date';
import { feedback } from '../../feedback/feedback';
import ConfirmDeleteDialog from '../../components/ConfirmDeleteDialog';
import EditReminderDialog from '../../components/EditReminderDialog';
import { sameTask } from '../../utils/taskEquality';
import { formatLeft } from '../dashboard/NextDeadline';
import { useI18n } from '../../i18n/index.jsx';
import SeenButton from '../../components/SeenButton';
import RsvpButtons from '../../components/RsvpButtons';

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

function TaskCard({ task, onToggle, onDelete, onEdit, isPrevious }) {
  const { t } = useI18n();
  const [showConfirm, setShowConfirm] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [showFocus, setShowFocus] = useState(false);
  const [swipe, setSwipe] = useState(0);
  const drag = useRef(null);
  const [localStatus, setLocalStatus] = useState(task.status);
  const [isUpdating, setIsUpdating] = useState(false);
  const [justChecked, setJustChecked] = useState(false);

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
  const soon = msLeft != null && msLeft >= 0 && msLeft < 3600000 && !isCompleted;
  const rail = isCompleted || isPrevious
    ? 'bg-slate-300'
    : isOverdue
    ? 'bg-rose-500'
    : soon || isHighPriority
    ? 'bg-amber-400'
    : 'bg-blue-500';
  const accent = '';

  // Touch swipe: right = complete / undo, left = edit. Mouse and pen use the buttons.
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
      else if (dx < -84 && onEdit && !isCompleted) setShowEdit(true);
    },
    onPointerCancel: () => { drag.current = null; setSwipe(0); },
  };
  const steps = task.subtasks || [];
  const stepsDone = steps.filter((x) => x.done).length;
  const toggleStep = (id) => onEdit?.(task.id, { subtasks: steps.map((x) => (x.id === id ? { ...x, done: !x.done } : x)) });

  return (
    <>
      <div
        {...swipeHandlers}
        style={{ transform: swipe ? `translateX(${swipe}px)` : undefined, transition: swipe ? 'none' : 'transform .2s ease', touchAction: 'pan-y' }}
        className={`rm-card-in py-3.5 pl-5 pr-4 sm:py-4 sm:pl-6 sm:pr-5 rounded-2xl border transition-all duration-300 ease-out motion-reduce:transition-none group relative overflow-hidden ${accent} ${
          isCompleted || isPrevious
            ? 'bg-slate-50 border-slate-200 shadow-none'
            : 'rm-ios-card bg-white border-slate-200 hover:border-blue-200'
        }`}
      >
        <span aria-hidden="true" className={`absolute inset-y-0 left-0 w-1 ${rail}`} />
        <div className="flex items-start gap-3 sm:gap-4 relative z-10">
          {/* Status Toggle: padded to a ~40px touch target without shifting layout */}
          <button
            aria-label={isCompleted ? 'Mark task as pending' : 'Mark task as completed'}
            aria-pressed={isCompleted}
            onClick={handleStatusChange}
            disabled={isUpdating}
            className="-m-2 p-2 mt-0 rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 shrink-0 transition-transform active:scale-90"
          >
            {isUpdating && !isCompleted ? (
              <Loader2 className="text-blue-500 animate-spin" size={24} strokeWidth={2.5} />
            ) : isCompleted ? (
              <CheckCircle2
                className={`text-emerald-500 drop-shadow-sm ${justChecked ? 'rm-pop' : 'scale-110'}`}
                size={24}
                strokeWidth={2.5}
              />
            ) : (
              <Circle
                className="text-slate-500 hover:text-blue-500 hover:scale-110 transition-all duration-300"
                size={24}
                strokeWidth={2.5}
              />
            )}
          </button>

          {/* Content */}
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              {task.category && (
                <span
                  className={`text-[10px] sm:text-[11px] font-bold px-2.5 py-0.5 rounded-md border uppercase tracking-wider transition-colors duration-500 ${
                    isCompleted
                      ? 'bg-slate-100 text-slate-600 border-slate-200'
                      : getCategoryStyle(task.category)
                  }`}
                >
                  {task.category}
                </span>
              )}

              {isHighPriority && (
                <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700 sm:text-[11px]">
                  <Flame size={11} strokeWidth={2.75} aria-hidden="true" /> High
                </span>
              )}
              {steps.length > 0 && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600">
                  <ListChecks size={12} strokeWidth={2.5} aria-hidden="true" /> {stepsDone}/{steps.length}
                </span>
              )}

              {isRecurring && (
                <span
                  className={`inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-bold px-2 py-0.5 rounded-md border bg-blue-50 border-blue-200 text-blue-700 ${''}`}
                >
                  <Repeat size={11} strokeWidth={2.75} aria-hidden="true" />
                  {task.schedule_label || (task.schedule_type === 'daily' ? 'Every day' : 'Every week')}
                </span>
              )}

              {task.due_date && relativeTimeString && (
                <span
                  className={`flex items-center text-xs font-bold transition-colors duration-500 ${
                    isCompleted ? 'text-slate-600' : isOverdue ? 'text-rose-600' : 'text-slate-600'
                  }`}
                >
                  <Clock size={12} className="mr-1.5 shrink-0" strokeWidth={2.5} />
                  <span className="min-w-0 break-words">{relativeTimeString} · {formatDueIst(task.due_date)} IST</span>
                </span>
              )}

              {task.needsSync && (
                <span
                  title="Saved on this device. It will upload when you're online."
                  className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700"
                >
                  <CloudOff size={11} strokeWidth={2.5} aria-hidden="true" />
                  Not synced
                </span>
              )}
            </div>

            <h3
              data-no-translate
              className={`text-base sm:text-[17px] font-semibold leading-snug break-words transition-colors duration-500 ${
                isCompleted ? 'text-slate-600' : 'text-slate-900'
              }`}
            >
              {task.title}
            </h3>

            {task.description && (
              <p
                data-no-translate
                className={`mt-1.5 text-[13px] sm:text-sm font-medium line-clamp-2 transition-colors duration-500 ${
                  'text-slate-600'
                }`}
              >
                {task.description}
              </p>
            )}
            <SeenButton task={task} />
            <RsvpButtons task={task} />
            {steps.length > 0 && !isCompleted && onEdit && (
              <ul className="mt-2.5 space-y-1.5">
                {steps.map((x) => (
                  <li key={x.id}>
                    <label className="flex cursor-pointer items-center gap-2 text-[13px] font-medium text-slate-700">
                      <input type="checkbox" checked={!!x.done} onChange={() => toggleStep(x.id)} className="h-4 w-4 shrink-0 rounded accent-blue-600" />
                      <span data-no-translate className={x.done ? 'text-slate-500' : ''}>{x.text}</span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {msLeft != null && !isCompleted && !isPrevious && (
            <div className="hidden sm:block shrink-0 text-right pr-1">
              <p data-no-translate className={`text-lg font-semibold leading-none tabular-nums ${isOverdue ? 'text-rose-600' : soon ? 'text-amber-600' : 'text-slate-800'}`}>{formatLeft(msLeft)}</p>
              <p className="mt-1 text-xs text-slate-500">{msLeft < 0 ? t('late') : t('left')}</p>
            </div>
          )}

          {/* Edit + Delete: always visible so they work on touch devices too */}
          <div className="flex shrink-0 items-center -mr-1 -mt-1">
            {!isCompleted && !isPrevious && (
              <button
                aria-label={`Focus timer: ${task.title}`}
                title="Focus timer"
                onClick={() => setShowFocus(true)}
                className="text-slate-500 hover:text-blue-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 p-2.5 rounded-xl hover:bg-blue-50 transition-all"
              >
                <Timer size={17} strokeWidth={2.5} />
              </button>
            )}
            {!isCompleted && !isPrevious && <CalendarMenu task={task} className="hidden sm:block" />}
            {onEdit && !isCompleted && (
              <button
                aria-label={`Edit task: ${task.title}`}
                title="Edit"
                onClick={() => setShowEdit(true)}
                className="text-slate-500 hover:text-blue-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 p-2.5 rounded-xl hover:bg-blue-50 transition-all"
              >
                <Pencil size={17} strokeWidth={2.5} />
              </button>
            )}
            <button
              aria-label={`Delete task: ${task.title}`}
              title="Delete"
              onClick={() => setShowConfirm(true)}
              className="text-slate-500 hover:text-red-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-400 p-2.5 rounded-xl hover:bg-red-50 transition-all"
            >
              <Trash2 size={18} strokeWidth={2.5} />
            </button>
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
    prev.isPrevious === next.isPrevious &&
    sameTask(prev.task, next.task)
);
