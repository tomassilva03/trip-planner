"use client";
/**
 * A date field: a button showing the date, which opens a one-month calendar where the date can
 * also be typed as DD/MM/YYYY, with Cancel and Apply. Adapted from BoardUI's DatePicker (MIT,
 * github.com/BoardUI/boardui, components/base/date-picker), restyled with the app's tokens and
 * without its animation, icon and class-merging libraries. Values are ISO dates ("2027-02-06").
 */
import { useId, useRef, useState } from "react";
import {
  Button,
  Calendar,
  CalendarCell,
  CalendarGrid,
  CalendarGridBody,
  CalendarGridHeader,
  CalendarHeaderCell,
  Dialog,
  Heading,
  I18nProvider,
  Popover,
} from "react-aria-components";
import { CalendarDate, parseDate } from "@internationalized/date";
import { useI18n } from "@/i18n/client";
import { LOCALE_TAG } from "@/i18n/locale";
import { dayLabelLong } from "@/lib/trip";

function toDate(iso: string | null | undefined): CalendarDate | null {
  if (!iso) return null;
  try {
    return parseDate(iso);
  } catch {
    return null;
  }
}

const pad = (n: number) => String(n).padStart(2, "0");
const typedText = (d: CalendarDate | null) => (d ? `${pad(d.day)}/${pad(d.month)}/${d.year}` : "");

/** "06/02/2027" (or "2027-02-06") to a date, or null if it is not a real date. */
export function parseTyped(text: string): CalendarDate | null {
  const s = text.trim();
  const dmy = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(s);
  const ymd = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  const [y, m, d] = dmy
    ? [+dmy[3], +dmy[2], +dmy[1]]
    : ymd
      ? [+ymd[1], +ymd[2], +ymd[3]]
      : [0, 0, 0];
  if (!y || m < 1 || m > 12 || d < 1) return null;
  const date = new CalendarDate(y, m, d);
  // CalendarDate quietly moves 30 Feb to 28 Feb; that is a typo, not a date.
  return date.day === d && date.month === m ? date : null;
}

function CalendarIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.5" y="5" width="17" height="15.5" rx="3" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M3.5 10h17M8 3v4M16 3v4"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function Chevron({ dir }: { dir: "left" | "right" }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d={dir === "left" ? "M9.5 4 5.5 8l4 4" : "M6.5 4l4 4-4 4"}
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const navButton =
  "flex size-9 cursor-pointer items-center justify-center rounded-lg text-ink-2 outline-none transition-colors hover:bg-grid hover:text-ink focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent";

export function DatePicker({
  label,
  value,
  onChange,
  min,
  max,
  disabled,
}: {
  label: string;
  /** ISO date, or "" for none. */
  value: string;
  onChange: (iso: string) => void;
  min?: string;
  max?: string;
  disabled?: boolean;
}) {
  const { locale, t } = useI18n();
  const tp = t.app.datePicker;
  const id = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const current = toDate(value);
  const minValue = toDate(min) ?? undefined;
  const maxValue = toDate(max) ?? undefined;

  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState<CalendarDate | null>(current);
  const [text, setText] = useState(typedText(current));
  // A typed date moves the calendar to its month: a fresh Calendar shows the selected month.
  const [calendarKey, setCalendarKey] = useState(0);
  // Inside a modal <dialog> (the flight form), the calendar must open inside it: anything
  // outside the dialog sits under it and cannot be clicked.
  const [container, setContainer] = useState<Element | undefined>();

  const inRange = (d: CalendarDate) =>
    (!minValue || d.compare(minValue) >= 0) && (!maxValue || d.compare(maxValue) <= 0);

  const openPicker = (button: HTMLButtonElement) => {
    setContainer(button.closest("dialog") ?? undefined);
    setPending(current);
    setText(typedText(current));
    setOpen(true);
  };

  const pick = (d: CalendarDate | null) => {
    setPending(d);
    setText(typedText(d));
  };

  /** The typed text, if it is a date in range; otherwise the text goes back to the last date. */
  const readText = (): CalendarDate | null => {
    const d = parseTyped(text);
    if (d && inRange(d)) {
      if (!pending || d.compare(pending) !== 0) setCalendarKey((k) => k + 1);
      pick(d);
      return d;
    }
    setText(typedText(pending));
    return null;
  };

  const apply = (d: CalendarDate | null) => {
    if (!d) return;
    onChange(d.toString());
    setOpen(false);
  };

  return (
    <I18nProvider locale={LOCALE_TAG[locale]}>
      <div className="field-label">
        <label id={`${id}-label`} htmlFor={`${id}-trigger`}>
          {label}
        </label>
        <button
          ref={triggerRef}
          id={`${id}-trigger`}
          type="button"
          disabled={disabled}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-labelledby={`${id}-label ${id}-value`}
          onClick={(e) => (open ? setOpen(false) : openPicker(e.currentTarget))}
          className="field flex cursor-pointer items-center gap-2.5 text-left font-normal disabled:cursor-not-allowed disabled:opacity-60"
        >
          <span className="text-ink-2">
            <CalendarIcon />
          </span>
          <span id={`${id}-value`} className={current ? "num" : "text-muted"}>
            {current ? `${dayLabelLong(value, locale)} ${current.year}` : tp.choose}
          </span>
        </button>
      </div>

      <Popover
        triggerRef={triggerRef}
        isOpen={open}
        onOpenChange={setOpen}
        placement="bottom end"
        offset={6}
        UNSTABLE_portalContainer={container}
        className="z-50 origin-top-right rounded-3xl border border-line bg-surface p-3 shadow-[var(--lift)] outline-none transition duration-150 ease-out data-[entering]:scale-95 data-[entering]:opacity-0 data-[exiting]:scale-95 data-[exiting]:opacity-0"
      >
        <Dialog aria-label={tp.calendar(label)} className="outline-none">
          <Calendar
            key={calendarKey}
            aria-label={tp.calendar(label)}
            value={pending}
            onChange={pick}
            minValue={minValue}
            maxValue={maxValue}
            defaultFocusedValue={pending ?? minValue}
          >
            <header className="flex items-center justify-between gap-2 pb-1">
              <Button slot="previous" aria-label={tp.previous} className={navButton}>
                <Chevron dir="left" />
              </Button>
              <Heading className="text-[0.9375rem] font-medium first-letter:uppercase" />
              <Button slot="next" aria-label={tp.next} className={navButton}>
                <Chevron dir="right" />
              </Button>
            </header>
            <CalendarGrid
              weekdayStyle="short"
              className="border-separate"
              style={{ borderSpacing: "2px 4px" }}
            >
              <CalendarGridHeader>
                {(day) => (
                  <CalendarHeaderCell className="h-8 text-center text-xs font-medium text-muted">
                    {/* Portuguese "short" names are whole words ("segunda"): keep three letters. */}
                    {day.replace(/\.$/, "").slice(0, 3)}
                  </CalendarHeaderCell>
                )}
              </CalendarGridHeader>
              <CalendarGridBody>
                {(date) => (
                  <CalendarCell
                    date={date}
                    className={({
                      isSelected,
                      isDisabled,
                      isUnavailable,
                      isOutsideMonth,
                      isFocusVisible,
                    }) =>
                      [
                        "num relative flex size-9 items-center justify-center rounded-lg text-[0.9375rem] outline-none transition-colors duration-100",
                        isOutsideMonth && "invisible",
                        isSelected
                          ? "bg-accent font-medium text-on-accent"
                          : isDisabled || isUnavailable
                            ? "cursor-default text-axis"
                            : "cursor-pointer text-ink hover:bg-grid",
                        isUnavailable && "line-through",
                        isFocusVisible && "ring-2 ring-accent ring-offset-2 ring-offset-surface",
                      ]
                        .filter(Boolean)
                        .join(" ")
                    }
                  >
                    {({ formattedDate, isToday, isSelected }) => (
                      <>
                        {formattedDate}
                        {isToday && (
                          <span
                            aria-hidden="true"
                            className={`absolute bottom-1 left-1/2 size-1 -translate-x-1/2 rounded-full ${
                              isSelected ? "bg-on-accent" : "bg-accent"
                            }`}
                          />
                        )}
                      </>
                    )}
                  </CalendarCell>
                )}
              </CalendarGridBody>
            </CalendarGrid>
          </Calendar>

          <div className="mt-2 flex flex-col gap-2 border-t border-line pt-3">
            <input
              type="text"
              inputMode="numeric"
              dir="ltr"
              aria-label={tp.typed}
              placeholder={locale === "pt" ? "DD/MM/AAAA" : "DD/MM/YYYY"}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onBlur={readText}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  apply(readText());
                }
              }}
              className="field num h-10 w-full px-3 text-[0.9375rem]"
            />
            <div className="flex justify-end gap-2">
              <button type="button" className="btn btn-sm" onClick={() => setOpen(false)}>
                {tp.cancel}
              </button>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                disabled={!pending}
                onClick={() => apply(pending)}
              >
                {tp.apply}
              </button>
            </div>
          </div>
        </Dialog>
      </Popover>
    </I18nProvider>
  );
}
