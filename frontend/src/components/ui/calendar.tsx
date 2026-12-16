"use client";

import {
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from "lucide-react";
import * as React from "react";
import { format, startOfToday } from "date-fns";
import { DayButton, DayPicker, getDefaultClassNames } from "react-day-picker";

import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

// DayPicker is generic over its mode (single/range/multiple). The wrapper
// forwards whatever the caller passes, plus its own onSelect guard, so use an
// untyped handle for JSX to avoid the union rejecting the merged props.
const DayPickerAny = DayPicker as unknown as React.ComponentType<any>;

function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  captionLayout = "label",
  buttonVariant = "ghost",
  formatters,
  components,
  ...props
}: React.ComponentProps<typeof DayPicker> & {
  buttonVariant?: React.ComponentProps<typeof Button>["variant"];
}) {
  const defaultClassNames = getDefaultClassNames();
  const today = startOfToday();
  const disabledMatchers = props.disabled
    ? Array.isArray(props.disabled)
      ? [...props.disabled, { before: today }]
      : [props.disabled, { before: today }]
    : { before: today };

  // When the calendar marks booked days (modifiers.booked), a range selection
  // may not span one of them — ignore the pick and tell the customer, so they
  // don't end up choosing dates that include a booked day.
  const bookedMatcher = (props as any).modifiers?.booked as
    | ((date: Date) => boolean)
    | undefined;
  const userOnSelect = (props as any).onSelect;
  const guardedOnSelect = React.useMemo(() => {
    if (!bookedMatcher || typeof userOnSelect !== "function") {
      return userOnSelect;
    }
    return (value: any, ...rest: any[]) => {
      const from = value && typeof value === "object" ? value.from : undefined;
      const to = value && typeof value === "object" ? value.to : undefined;
      if (from) {
        const cursor = new Date(from);
        const end = to || from;
        let includesBooked = false;
        while (cursor <= end) {
          if (bookedMatcher(new Date(cursor))) {
            includesBooked = true;
            break;
          }
          cursor.setDate(cursor.getDate() + 1);
        }
        if (includesBooked) {
          toast.error(
            "Some of the dates you selected are already booked. Please choose other dates.",
          );
          // Start a fresh selection from the day just clicked, so the previous
          // start date does not keep blocking the next pick.
          const trigger = rest[0] instanceof Date ? rest[0] : null;
          if (trigger) {
            userOnSelect({ from: trigger, to: undefined }, ...rest);
          }
          return;
        }
      }
      userOnSelect(value, ...rest);
    };
  }, [bookedMatcher, userOnSelect]);

  return (
    <DayPickerAny
      showOutsideDays={showOutsideDays}
      className={cn(
        "bg-background group/calendar p-3 [--cell-size:--spacing(8)] [[data-slot=card-content]_&]:bg-transparent [[data-slot=popover-content]_&]:bg-transparent",
        // Force orange on selected day…
        "[&_button[aria-selected='true']]:!bg-brand-orange-500 [&_button[aria-selected='true']]:!text-white [&_button[aria-selected='true']:hover]:!bg-brand-orange-500",
        // …but DO NOT color selected outside days (prevents the “two selected dates” look)
        "[&_button.rdp-day_selected.rdp-day_outside]:!bg-transparent [&_button.rdp-day_selected.rdp-day_outside]:!text-muted-foreground",
        "[&_button.rdp-day_outside[aria-selected='true']]:!bg-transparent [&_button.rdp-day_outside[aria-selected='true']]:!text-muted-foreground",
        String.raw`rtl:**:[.rdp-button\_next>svg]:rotate-180`,
        String.raw`rtl:**:[.rdp-button\_previous>svg]:rotate-180`,
        className,
      )}
      captionLayout={captionLayout}
      formatters={{
        // Use date-fns (deterministic, bundled locale) instead of
        // toLocaleString, whose output depends on the runtime locale/timezone
        // and causes SSR/client hydration mismatches.
        formatCaption: (date: Date) => format(date, "MMM yyyy"),
        formatMonthDropdown: (date: Date) => format(date, "MMM"),
        ...formatters,
      }}
      classNames={{
        root: cn("w-fit", defaultClassNames.root),
        months: cn(
          "flex gap-4 flex-col md:flex-row relative",
          defaultClassNames.months,
        ),
        month: cn("flex flex-col w-full gap-4", defaultClassNames.month),
        nav: cn(
          "flex items-center gap-1 w-full absolute top-0 inset-x-0 justify-between",
          defaultClassNames.nav,
        ),
        button_previous: cn(
          buttonVariants({ variant: buttonVariant }),
          "size-(--cell-size) aria-disabled:opacity-50 p-0 select-none",
          defaultClassNames.button_previous,
        ),
        button_next: cn(
          buttonVariants({ variant: buttonVariant }),
          "size-(--cell-size) aria-disabled:opacity-50 p-0 select-none",
          defaultClassNames.button_next,
        ),
        month_caption: cn(
          "flex items-center justify-center h-(--cell-size) w-full px-(--cell-size)",
          defaultClassNames.month_caption,
        ),
        dropdowns: cn(
          "w-full flex items-center text-sm font-medium justify-center h-(--cell-size) gap-1.5",
          defaultClassNames.dropdowns,
        ),
        dropdown_root: cn(
          "relative has-focus:border-ring border border-input shadow-xs has-focus:ring-ring/50 has-focus:ring-[3px] rounded-md",
          defaultClassNames.dropdown_root,
        ),
        dropdown: cn(
          "absolute bg-popover inset-0 opacity-0",
          defaultClassNames.dropdown,
        ),
        caption_label: cn(
          "select-none font-medium",
          captionLayout === "label"
            ? "text-sm"
            : "rounded-md pl-2 pr-1 flex items-center gap-1 text-sm h-8 [&>svg]:text-muted-foreground [&>svg]:size-3.5",
          defaultClassNames.caption_label,
        ),
        table: "w-full border-collapse",
        weekdays: cn("flex", defaultClassNames.weekdays),
        weekday: cn(
          "text-muted-foreground rounded-md flex-1 font-normal text-[0.8rem] select-none",
          defaultClassNames.weekday,
        ),
        week: cn("flex w-full mt-2", defaultClassNames.week),
        week_number_header: cn(
          "select-none w-(--cell-size)",
          defaultClassNames.week_number_header,
        ),
        week_number: cn(
          "text-[0.8rem] select-none text-muted-foreground",
          defaultClassNames.week_number,
        ),
        day: cn(
          "relative w-full h-full p-0 text-center [&:first-child[data-selected=true]_button]:rounded-l-md [&:last-child[data-selected=true]_button]:rounded-r-md group/day aspect-square select-none",
          defaultClassNames.day,
        ),
        range_start: cn(
          "rounded-l-md rounded-r-none bg-brand-orange-500 text-white",
          defaultClassNames.range_start,
        ),
        range_middle: cn(
          "rounded-none bg-brand-orange-500 text-white",
          defaultClassNames.range_middle,
        ),
        range_end: cn(
          "rounded-r-md bg-brand-orange-500 text-white",
          defaultClassNames.range_end,
        ),
        today: cn(
          "bg-accent text-accent-foreground rounded-md data-[selected=true]:rounded-none",
          defaultClassNames.today,
        ),
        outside: cn(
          "text-muted-foreground aria-selected:text-muted-foreground",
          defaultClassNames.outside,
        ),
        disabled: cn("text-muted-foreground", defaultClassNames.disabled),
        hidden: cn("invisible", defaultClassNames.hidden),
        ...classNames,
      }}
      components={{
        Root: ({ className, rootRef, ...props }: any) => {
          return (
            <div
              data-slot="calendar"
              ref={rootRef}
              className={cn(className)}
              {...props}
            />
          );
        },
        Chevron: ({ className, orientation, ...props }: any) => {
          if (orientation === "left") {
            return (
              <ChevronLeftIcon className={cn("size-4", className)} {...props} />
            );
          }

          if (orientation === "right") {
            return (
              <ChevronRightIcon
                className={cn("size-4", className)}
                {...props}
              />
            );
          }

          return (
            <ChevronDownIcon className={cn("size-4", className)} {...props} />
          );
        },
        DayButton: CalendarDayButton,
        WeekNumber: ({ children, ...props }: any) => {
          return (
            <td {...props}>
              <div className="flex size-(--cell-size) items-center justify-center text-center">
                {children}
              </div>
            </td>
          );
        },
        ...components,
      }}
      {...props}
      disabled={disabledMatchers}
      onSelect={guardedOnSelect as any}
    />
  );
}

function CalendarDayButton({
  className,
  day,
  modifiers,
  ...props
}: React.ComponentProps<typeof DayButton>) {
  const defaultClassNames = getDefaultClassNames();

  const ref = React.useRef<HTMLButtonElement>(null);
  React.useEffect(() => {
    if (modifiers.focused) ref.current?.focus();
  }, [modifiers.focused]);

  const isSingleSelected =
    modifiers.selected &&
    !modifiers.range_start &&
    !modifiers.range_end &&
    !modifiers.range_middle;

  const button = (
    <Button
      ref={ref}
      variant="ghost"
      size="icon"
      data-day={format(day.date, "yyyy-MM-dd")}
      data-selected-single={isSingleSelected}
      data-range-start={modifiers.range_start}
      data-range-end={modifiers.range_end}
      data-range-middle={modifiers.range_middle}
      data-outside={modifiers.outside}
      className={cn(
        // Force orange for selected **non-outside** days
        "aria-selected:data-[outside=false]:!bg-brand-orange-500 aria-selected:data-[outside=false]:!text-white",
        "data-[selected-single=true]:data-[outside=false]:!bg-brand-orange-500 data-[selected-single=true]:data-[outside=false]:!text-white",
        // Keep outside days neutral even if they’re technically “selected” duplicates
        "data-[outside=true]:aria-selected:!bg-transparent data-[outside=true]:aria-selected:!text-muted-foreground",
        // Base day styles
        "data-[range-middle=true]:bg-brand-orange-500 data-[range-middle=true]:text-white",
        "group-data-[focused=true]/day:border-ring group-data-[focused=true]/day:ring-ring/50",
        "dark:hover:text-accent-foreground flex aspect-square size-auto w-full min-w-(--cell-size) flex-col gap-1 leading-none font-normal",
        "group-data-[focused=true]/day:relative group-data-[focused=true]/day:z-10 group-data-[focused=true]/day:ring-[3px]",
        "data-[range-end=true]:rounded-md data-[range-end=true]:rounded-r-md data-[range-middle=true]:rounded-none data-[range-start=true]:rounded-l-md data-[range-start=true]:rounded-r-none",
        "[&>span]:text-xs [&>span]:opacity-70",
        modifiers.booked
          ? "!bg-red-100 !text-red-600 !opacity-100 !font-semibold !rounded-full cursor-not-allowed hover:!bg-red-100"
          : modifiers.disabled
            ? "text-muted-foreground opacity-50"
            : "",
        defaultClassNames.day,
        className,
      )}
      {...props}
    />
  );

  if (!modifiers.booked) {
    return button;
  }

  return (
    <div className="relative group/booked">
      {button}
      <div className="pointer-events-none absolute left-1/2 top-0 z-50 -translate-x-1/2 -translate-y-[110%] opacity-0 transition-opacity group-hover/booked:opacity-100">
        <div className="rounded-[18px] bg-black opacity-100 px-4 py-2 text-[13px] font-medium text-white whitespace-nowrap">
          Not available to book.
        </div>
        <div className="mx-auto -mt-2 h-3 w-3 rotate-45 bg-black opacity-100" />
      </div>
    </div>
  );
}

export { Calendar, CalendarDayButton };
