// A stand-in Safelight API for unit tests, over real React and zustand. It has
// only what this extension uses: reading any other member throws, naming it,
// so a test shows what to add here when the extension starts using more.
//
// The develop, catalog and UI stores are zustand stores holding the fields the
// extension reads. The develop store also holds the photo's param bag and
// counts its commits, so a test can tell that the extension never edits the
// photo. setViewValues records each call, prewarmStages counts its calls and
// the settings are a Map that tells its listeners of each write. The UI kit's
// SegmentedControl is a row of buttons, its Button a native button, its Select
// a native select and its StatusButton a plain button marked as the kit's.
// Core's Popover is a dialog drawn while open that keeps the props it was last
// drawn with; its Esc and outside-press handling is core's, so a test calls its
// onClose.

import * as React from "react";
import { create, type StoreApi, type UseBoundStore } from "zustand";
import type {
  CatalogPhoto,
  KeyActionContribution,
  PopoverProps,
  ProcessingStageContribution,
  SafelightAPI,
  SegmentedControlProps,
  SelectProps,
  SettingsContribution,
  SlotContribution,
  StatusButtonProps,
} from "../../src/safelight";
import { EXTENSION_ID } from "../../src/ids";

interface DevelopSlice {
  photoId: string | null;
  sourceSize: { width: number; height: number; fullWidth: number; fullHeight: number; native: boolean };
  paramBag: Record<string, unknown>;
  setDynParams(patch: Record<string, unknown>): void;
  commitEdit(label: string): Promise<void>;
}
interface CatalogSlice {
  photos: CatalogPhoto[];
}
interface UiSlice {
  activeModule: string;
}

type Store<T> = UseBoundStore<StoreApi<T>>;

/** The members of SafelightAPI this fake implements, typed against the real thing. */
type FakeMembers = Pick<
  SafelightAPI,
  "version" | "extensionId" | "react" | "registerProcessingStage" | "registerSlot" | "registerKeybinding" | "registerSettings" | "unregisterProcessingStage"
> & {
  settings: SafelightAPI["settings"];
  i18n: SafelightAPI["i18n"];
  keybindings: Pick<SafelightAPI["keybindings"], "getBinding">;
  components: Pick<SafelightAPI["components"], "Popover">;
  navigation: Pick<SafelightAPI["navigation"], "current">;
  ui: Pick<SafelightAPI["ui"], "Button" | "Field" | "Row" | "SegmentedControl" | "Select" | "Stack" | "StatusButton">;
  develop: Pick<SafelightAPI["develop"], "setViewValues" | "prewarmStages">;
  library: Pick<SafelightAPI["library"], "isRawName">;
  stores: { useDevelopStore: Store<DevelopSlice>; useCatalogStore: Store<CatalogSlice>; useUIStore: Store<UiSlice>; create: SafelightAPI["stores"]["create"] };
};

export interface Rig {
  api: SafelightAPI;
  stages: ProcessingStageContribution[];
  unregistered: string[];
  slots: SlotContribution[];
  keys: KeyActionContribution[];
  settingsSections: SettingsContribution[];
  /** Every setViewValues call, in order. */
  viewValues: (Record<string, unknown> | null)[];
  /** How many prewarmStages calls were made. */
  prewarms(): number;
  settings: Map<string, unknown>;
  develop: Store<DevelopSlice>;
  catalog: Store<CatalogSlice>;
  ui: Store<UiSlice>;
  /** The module navigation.current() answers, apart from the UI store the view listens to. */
  nav: { module: string };
  /** Moves both: what navigation answers and the store whose change the view hears. */
  goTo(module: string): void;
  /** The props the Popover was last drawn with, or null before it is drawn. */
  popover(): PopoverProps | null;
  /** The labels of the undo steps the extension made. */
  commits: string[];
  /** Every key the extension asked api.i18n for, in any language. */
  asked: Set<string>;
}

/** Fills `{name}` placeholders the way core does; plural forms aren't needed here. */
const fill = (text: string, values?: Readonly<Record<string, string | number>>): string =>
  text.replace(/\{(\w+)\}/g, (token, name: string) => (values?.[name] === undefined ? token : String(values[name])));

export function photo(id: string, rawExposureBias?: number, filename = `${id}.RAF`): CatalogPhoto {
  return { id, filename, exif: rawExposureBias === undefined ? {} : { rawExposureBias } } as CatalogPhoto;
}

export function fakeApi({ language = "en", messages = {} as Record<string, string> } = {}): Rig {
  const asked = new Set<string>();
  const t = (key: string, values?: Readonly<Record<string, string | number>>): string => {
    asked.add(key);
    return fill(messages[key] ?? key, values);
  };
  const stages: ProcessingStageContribution[] = [];
  const unregistered: string[] = [];
  const slots: SlotContribution[] = [];
  const keys: KeyActionContribution[] = [];
  const settingsSections: SettingsContribution[] = [];
  const viewValues: (Record<string, unknown> | null)[] = [];
  const commits: string[] = [];
  let prewarms = 0;
  const settings = new Map<string, unknown>();
  const settingListeners = new Set<(key: string, value: unknown) => void>();

  const develop = create<DevelopSlice>()((set) => ({
    photoId: "p1",
    sourceSize: { width: 0, height: 0, fullWidth: 0, fullHeight: 0, native: false },
    paramBag: {},
    setDynParams: (patch) => set((s) => ({ paramBag: { ...s.paramBag, ...patch } })),
    commitEdit: (label) => {
      commits.push(label);
      return Promise.resolve();
    },
  }));
  const catalog = create<CatalogSlice>()(() => ({ photos: [photo("p1"), photo("p2", -0.72)] }));
  const ui = create<UiSlice>()(() => ({ activeModule: "develop" }));
  const nav = { module: "develop" };
  let popoverProps: PopoverProps | null = null;


  function SegmentedControl({ value, onChange, options }: SegmentedControlProps) {
    return React.createElement(
      "div",
      { role: "group" },
      options.map((o) =>
        React.createElement("button", { key: o.value, type: "button", title: o.title, "aria-pressed": o.value === value, onClick: () => onChange(o.value) }, o.label),
      ),
    );
  }

  function Select({ value, onChange, options, ariaLabel }: SelectProps) {
    return React.createElement(
      "select",
      { value, "aria-label": ariaLabel, onChange: (e: React.ChangeEvent<HTMLSelectElement>) => onChange(e.target.value) },
      (options ?? []).map((o) => React.createElement("option", { key: o.value, value: o.value }, o.label)),
    );
  }

  function StatusButton({ pressed, expanded, children, ...rest }: StatusButtonProps) {
    return React.createElement(
      "button",
      { type: "button", ...rest, "data-status-button": "", "aria-pressed": pressed, "aria-expanded": expanded },
      children,
    );
  }

  function Popover(props: PopoverProps) {
    popoverProps = props;
    return props.open ? React.createElement("div", { role: "dialog", "aria-label": props.ariaLabel }, props.children) : null;
  }

  const members: FakeMembers = {
    version: 1,
    extensionId: EXTENSION_ID,
    react: React,
    registerProcessingStage: (c) => void stages.push(c),
    unregisterProcessingStage: (id) => void unregistered.push(id),
    registerSlot: (c) => void slots.push(c),
    registerKeybinding: (c) => void keys.push(c),
    registerSettings: (c) => void settingsSections.push(c),
    settings: {
      get: <T,>(key: string, fallback: T): T => (settings.has(key) ? (settings.get(key) as T) : fallback),
      set: (key, value) => {
        settings.set(key, value);
        for (const l of settingListeners) l(key, value);
      },
      onChange: (cb) => {
        settingListeners.add(cb);
        return () => void settingListeners.delete(cb);
      },
    },
    i18n: {
      t,
      useT: () => t,
      language: () => language,
      useLanguage: () => language,
      onChange: () => () => {},
    },
    keybindings: { getBinding: (id) => keys.find((k) => k.id === id)?.defaultCombo ?? "" },
    components: { Popover },
    ui: {
      Button: ({ variant: _variant, size: _size, active: _active, full: _full, ...rest }) => React.createElement("button", { type: "button", ...rest }),
      Field: ({ label, children }) => React.createElement("div", null, label, children),
      SegmentedControl,
      Select,
      Row: ({ children }) => React.createElement("div", null, children),
      Stack: ({ children }) => React.createElement("div", null, children),
      StatusButton,
    },
    navigation: { current: () => nav.module },
    develop: {
      setViewValues: (values) => void viewValues.push(values),
      prewarmStages: () => void prewarms++,
    },
    library: { isRawName: (name) => /\.(raf|nef|cr3|dng)$/i.test(name) },
    stores: { useDevelopStore: develop, useCatalogStore: catalog, useUIStore: ui, create },
  };

  return {
    // The fake implements a typed subset; the strict proxy turns any other
    // member's read into a test failure that names it.
    api: strict(members, "api") as unknown as SafelightAPI,
    stages,
    unregistered,
    slots,
    keys,
    settingsSections,
    viewValues,
    prewarms: () => prewarms,
    settings,
    develop,
    catalog,
    ui,
    nav,
    goTo: (module) => {
      nav.module = module;
      ui.setState({ activeModule: module });
    },
    popover: () => popoverProps,
    commits,
    asked,
  };
}

/** Wraps a plain object so reading a member it lacks throws, naming the member. */
function strict<T extends object>(target: T, path: string): T {
  return new Proxy(target, {
    get(obj, key, receiver) {
      if (typeof key === "symbol" || key === "then" || key === "toJSON") return Reflect.get(obj, key, receiver);
      if (!(key in obj)) throw new Error(`The fake API has no ${path}.${key}. Add it to test/support/fake-api.ts.`);
      const value: unknown = Reflect.get(obj, key, receiver);
      const isPlainObject = typeof value === "object" && value !== null && Object.getPrototypeOf(value) === Object.prototype;
      return isPlainObject && key !== "react" ? strict(value, `${path}.${key}`) : value;
    },
  });
}
