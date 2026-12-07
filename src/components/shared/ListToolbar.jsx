import { useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { Button } from "../ui/button";
import StatusTabs from "./StatusTabs";
import { FilterSearch, FilterChips, filterControlClass } from "./FilterBar";
import { ColumnSelector } from "./ColumnSelector";
import FilterDialog, { FilterSection } from "./FilterDialog";
import { MultiSelect } from "../ui/multi-select";
import { isFilterActive } from "../../hooks/useClientList";

/**
 * The toolbar every list page shares: tabs, search, the page's filters, the column picker,
 * page-specific `actions` (Export CSV, New Enquiry ...) and the active-filter chips.
 * Works with the object returned by useClientList or useStageList.
 *
 * `filtersInDialog` moves the filter selects into one Filters button + dialog (with an active count).
 * `dialogFilters` (nodes, e.g. <FilterSection>s) adds page-specific filters inside that dialog;
 * `dialogActiveCount` is how many of them are active. `extraFilters` renders page-specific controls (date chips, a multi-select ...) between
 * the filter selects and the column picker.
 */
export default function ListToolbar({ list, searchPlaceholder = "Search...", actions, extraFilters, showColumns = true, filtersInDialog = false, dialogFilters = null, dialogActiveCount = 0, onDialogClear }) {
  // Phones: the controls below the tabs fold away (closed by default); md+ always shows them.
  const [controlsOpen, setControlsOpen] = useState(false);
  const specs = list.filterSpec || [];
  const activeCount = specs.filter((f) => isFilterActive(f, list.filterValues[f.key])).length + dialogActiveCount;
  const selectFor = (f, full) => f.multi ? (
    <MultiSelect
      key={f.key}
      options={list.filterOptions[f.key] || []}
      value={list.filterValues[f.key] || []}
      onChange={(v) => list.setFilter(f.key, v)}
      placeholder={f.allLabel || `All ${f.label}`}
      className={full ? "w-full" : "w-[200px]"}
    />
  ) : (
    <select
      key={f.key}
      aria-label={f.label}
      value={list.filterValues[f.key]}
      onChange={(e) => list.setFilter(f.key, e.target.value)}
      className={`${filterControlClass} ${full ? "w-full" : "w-auto max-w-[220px]"}`}
    >
      <option value="all">{f.allLabel || `All ${f.label}`}</option>
      {(list.filterOptions[f.key] || []).map((v) => (
        <option key={v} value={v}>{v}</option>
      ))}
    </select>
  );
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <StatusTabs tabs={list.tabs} activeTab={list.tab} onChange={list.setTab} />
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setControlsOpen((o) => !o)}
          aria-expanded={controlsOpen}
          aria-label={controlsOpen ? "Hide filters" : "Show filters"}
          title={controlsOpen ? "Hide filters" : "Show filters"}
          className={`h-9 w-9 shrink-0 p-0 md:hidden ${controlsOpen ? "bg-accent" : ""}`}
        >
          <SlidersHorizontal className="h-4 w-4" />
        </Button>
        <div className={`${controlsOpen ? "flex" : "hidden"} w-full flex-wrap items-center gap-2 md:contents`}>
        <FilterSearch value={list.search} onChange={list.setSearch} placeholder={searchPlaceholder} className="min-w-[220px]" />
        {filtersInDialog ? (
          (specs.length > 0 || dialogFilters) && (
            <FilterDialog activeCount={activeCount} onClear={() => { list.clearAll(); onDialogClear?.(); }}>
              {specs.map((f) => (
                <FilterSection key={f.key} title={f.label}>{selectFor(f, true)}</FilterSection>
              ))}
              {dialogFilters}
            </FilterDialog>
          )
        ) : (
          specs.map((f) => selectFor(f, false))
        )}
        {extraFilters}
        {showColumns && list.columnPanel.columns.some((c) => !c.fixed) && <ColumnSelector {...list.columnPanel} />}
        {actions}
        </div>
      </div>
      <FilterChips chips={list.chips} onClearAll={list.clearAll} />
    </div>
  );
}
