import toast from "react-hot-toast";

/**
 * One place for every success / error / info message in the app, so they all look and behave the same.
 * Styling lives in theme.css (.rm-toast) so it follows light / dark / minimal themes automatically.
 *
 *   notify.success("Reminder created");
 *   notify.error(err, "Couldn't create reminder");   // pulls the server's message out of an Axios error
 */
import { createElement as h } from "react";
import { getErrorMessage } from "./errors";

const base = { className: "rm-toast", position: "top-center" };

export const notify = {
  success: (message, opts = {}) => toast.success(message, { ...base, duration: 2200, ...opts }),
  info: (message, opts = {}) => toast(message, { ...base, duration: 3500, icon: "ℹ️", ...opts }),
  // Accepts a string OR an error object. Errors stay on screen a little longer so they can be read.
  error: (errOrMessage, fallback = "Something went wrong. Please try again.", opts = {}) => {
    const message = typeof errOrMessage === "string" ? errOrMessage : getErrorMessage(errOrMessage, fallback);
    return toast.error(message, { ...base, duration: 5000, ...opts });
  },
  loading: (message, opts = {}) => toast.loading(message, { ...base, ...opts }),
  dismiss: (id) => toast.dismiss(id),
  /**
   * A reminder that arrived while the app is open: title, the "when" line and two buttons.
   * Stays 20 s (or until a button is tapped). `actions` = [{ label, run }].
   */
  reminder: (title, body, actions = [], opts = {}) =>
    toast(
      (item) =>
        h("div", { className: "rm-remind-toast", role: "alert" },
          h("span", { className: "rm-remind-icon", "aria-hidden": "true" }, "⏰"),
          h("div", { className: "rm-remind-text" },
            h("b", null, title),
            body ? h("span", null, body) : null,
            h("div", { className: "rm-remind-actions" },
              ...actions.map((a, i) =>
                h("button", {
                  key: a.label,
                  type: "button",
                  className: i === 0 ? "rm-remind-primary" : "rm-remind-secondary",
                  onClick: () => { toast.dismiss(item.id); a.run?.(); },
                }, a.label)),
              h("button", { type: "button", className: "rm-remind-close", "aria-label": "Close", onClick: () => toast.dismiss(item.id) }, "×")))),
      { ...base, duration: 20000, id: opts.id, ...opts },
    ),
  /** A success message with an Undo button (6 s). `onUndo` runs once; the toast closes as soon as it is tapped. */
  undo: (message, onUndo, { label = "Undo", ...opts } = {}) =>
    toast.success(
      (item) =>
        h("span", { className: "rm-undo-toast" },
          h("span", null, message),
          h("button", {
            type: "button",
            className: "rm-undo-btn",
            onClick: () => { toast.dismiss(item.id); onUndo?.(); },
          }, label)),
      { ...base, duration: 6000, ...opts },
    ),
};

export default notify;
