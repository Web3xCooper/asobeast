import type { AuthUser } from "@asobeast/shared";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import commonZh from "../../../messages/zh-CN/common.json";
import navigationZh from "../../../messages/zh-CN/navigation.json";
import { ENGLISH } from "@/i18n/english";
import { overEnglish } from "@/i18n/messages";
import { InterfaceLanguageSelect } from "@/components/layout/InterfaceLanguageSelect";
import { UserMenu } from "./UserMenu";

type ItemProps = {
  children?: ReactNode;
  role?: string;
  "aria-checked"?: boolean;
  onSelect?: (event: { preventDefault: () => void }) => void;
};

const mocks = vi.hoisted(() => ({
  user: null as unknown,
  update: vi.fn(),
  toastError: vi.fn(),
  items: [] as ItemProps[],
}));

vi.mock("./use-auth", () => ({ useAuth: () => ({ user: mocks.user }) }));
vi.mock("./use-sign-out", () => ({
  useSignOut: () => ({ isPending: false, mutate: vi.fn() }),
}));
vi.mock("@/lib/api", () => ({ updateTimePreference: mocks.update }));
vi.mock("sonner", () => ({ toast: { error: mocks.toastError } }));
vi.mock("./ChangePasswordDialog", () => ({
  ChangePasswordDialog: ({ trigger }: { trigger: ReactNode }) => trigger,
}));
vi.mock("@/components/ui/dropdown-menu", async () => {
  const { createElement, Fragment } = await import("react");
  const Pass = ({ children }: { children?: ReactNode }) =>
    createElement(Fragment, null, children);
  const Div = ({ children, role, "aria-checked": checked }: ItemProps) =>
    createElement(
      "div",
      { role: role ?? "menuitem", "aria-checked": checked },
      children,
    );
  return {
    DropdownMenu: Pass,
    DropdownMenuContent: ({ children }: { children?: ReactNode }) =>
      createElement("div", { role: "menu" }, children),
    DropdownMenuTrigger: Pass,
    DropdownMenuLabel: ({ children }: { children?: ReactNode }) =>
      createElement("div", null, children),
    DropdownMenuSeparator: () => createElement("hr"),
    DropdownMenuItem: (props: ItemProps) => {
      mocks.items.push(props);
      return createElement(Div, props);
    },
  };
});

const USER: AuthUser = {
  id: "u1",
  email: "owner@example.com",
  emailVerified: true,
  name: "Owner",
  role: "owner",
  plan: "pro",
  trialEndsAt: null,
  planExpiresAt: null,
  entitled: true,
  platformOperator: true,
};

const reload = vi.fn();

function render(
  locale: "en" | "zh-CN" = "en",
  children: ReactNode = <UserMenu />,
) {
  mocks.items = [];
  const messages =
    locale === "en"
      ? ENGLISH
      : {
          ...ENGLISH,
          common: overEnglish(ENGLISH.common, commonZh),
          navigation: overEnglish(ENGLISH.navigation, navigationZh),
        };
  return renderToStaticMarkup(
    <NextIntlClientProvider locale={locale} messages={messages} timeZone="UTC">
      {children}
    </NextIntlClientProvider>,
  );
}

function language(name: string) {
  const item = mocks.items.find(
    (candidate) =>
      candidate.role === "menuitemradio" && candidate.children === name,
  );
  if (!item?.onSelect) throw new Error("Missing language option: " + name);
  return item;
}

function choose(name: string) {
  const preventDefault = vi.fn();
  language(name).onSelect?.({ preventDefault });
  return preventDefault;
}

const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  mocks.user = USER;
  mocks.update.mockReset();
  mocks.toastError.mockReset();
  reload.mockReset();
  vi.stubGlobal("window", {
    location: { protocol: "https:", reload },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("UserMenu language switcher", () => {
  it("shows both languages directly below Change password", () => {
    const html = render();
    expect(html).toContain('aria-label="Interface language"');
    expect(html.indexOf("Change password")).toBeLessThan(
      html.indexOf("Interface language"),
    );
    expect(html.indexOf("Interface language")).toBeLessThan(
      html.indexOf("Admin area"),
    );
    expect(
      html.slice(
        html.indexOf("Change password"),
        html.indexOf("Interface language"),
      ),
    ).not.toContain("<hr");
    expect(language("English")["aria-checked"]).toBe(true);
    expect(language("简体中文")["aria-checked"]).toBe(false);
  });

  it("renders for non-admin users and not for signed-out visitors", () => {
    mocks.user = { ...USER, platformOperator: false };
    expect(render()).toContain("Interface language");
    mocks.user = null;
    expect(render()).toBe("");
  });

  it("keeps the menu open and saves the selected language before reloading", async () => {
    let finish!: () => void;
    mocks.update.mockReturnValue(
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
    );
    render();

    const prevented = choose("简体中文");
    expect(prevented).toHaveBeenCalledOnce();
    expect(mocks.update).toHaveBeenCalledExactlyOnceWith({ locale: "zh-CN" });
    choose("简体中文");
    expect(mocks.update).toHaveBeenCalledTimes(1);
    await flush();
    expect(reload).not.toHaveBeenCalled();

    finish();
    await flush();
    expect(reload).toHaveBeenCalledOnce();
  });

  it("switches from Chinese back to English", async () => {
    mocks.update.mockResolvedValue(USER);
    const html = render("zh-CN");
    expect(html).toContain('aria-label="界面语言"');
    expect(language("简体中文")["aria-checked"]).toBe(true);

    choose("English");
    await flush();
    expect(mocks.update).toHaveBeenCalledExactlyOnceWith({ locale: "en" });
    expect(reload).toHaveBeenCalledOnce();
  });

  it("does nothing when the current language is selected", async () => {
    render();
    expect(choose("English")).toHaveBeenCalledOnce();
    await flush();
    expect(mocks.update).not.toHaveBeenCalled();
    expect(reload).not.toHaveBeenCalled();
  });

  it("reports a failed save and allows another attempt", async () => {
    mocks.update
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(USER);
    render();

    choose("简体中文");
    await flush();
    expect(reload).not.toHaveBeenCalled();
    expect(mocks.toastError).toHaveBeenCalledExactlyOnceWith(
      "Could not save the interface language. Try again.",
    );

    choose("简体中文");
    await flush();
    expect(mocks.update).toHaveBeenCalledTimes(2);
    expect(reload).toHaveBeenCalledOnce();
  });

  it("keeps the settings language selector", () => {
    const html = render("en", <InterfaceLanguageSelect signedIn />);
    expect(html).toContain("<select");
    expect(html).toContain("Interface language");
    expect(html).toContain('value="zh-CN"');
  });
});
