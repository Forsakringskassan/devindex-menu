/* eslint-disable @typescript-eslint/restrict-template-expressions -- Technical debt */
/* eslint-disable @typescript-eslint/no-unsafe-assignment  -- Technical debt */
import {
    type Mock,
    type MockMatcher,
    type MockResponse,
    type StaticMockResponse,
} from "@forsakringskassan/apimock-express";

import client from "./client.js?raw"; // Using raw-loader for inline content
import scenarioElement from "./settings/scenario";
import textElement from "./settings/text";

import styling from "./style.scss";

export interface SelectOption {
    title: string;
    value: unknown;
}

export interface SelectSettings {
    type?: "select";
    key: string;
    title: string;
    reloadOnChange?: boolean;
    execOnChange?: string;
    description?: string;
    sessionStorage?: boolean;
    options: SelectOption[];
}

export interface LinkOption {
    title: string;
    href: string;
}

export interface LinkSettings {
    type: "links";
    title: string;
    description?: string;
    options: LinkOption[];
}

export interface TextSettings {
    type: "text";
    key: string;
    title: string;
    description?: string;
    options: LinkOption[];
}

export interface ScenarioSetting {
    type: "scenario";
    key: string;
    title: string;
    description?: string;
    cookies: Record<string, string | undefined>;
}

export type Settings =
    SelectSettings | LinkSettings | TextSettings | ScenarioSetting;

export interface MenuOptions {
    position?: "left" | "right";
}

export const ONE_MONTH_IN_SECONDS = 2_592_000;

const settingsNodes: DocumentFragment[] = [];

async function evaluateMock<T>(
    mock: MockResponse<T>,
): Promise<StaticMockResponse<T>> {
    /* if the mock is a `DynamicMockResponse` evaluate the function */
    if (typeof mock === "function") {
        const req = {};
        return await mock(req);
    }
    return mock;
}

/**
 * @param settings - The setting to generate markup for.
 * @returns Returns the generated markup as a string.
 */
function generateOptionMarkupForSelect(setting: SelectSettings): string {
    const reload = setting.reloadOnChange ?? true;
    const description = setting.description
        ? `<p>${setting.description}</p>`
        : "";
    const execOnChange = setting.execOnChange
        ? ` data-exec-on-change="${setting.execOnChange}"`
        : "";
    let markup = `<label for="${setting.key}" class="label">${setting.title}</label>${description}<select id="${setting.key}" data-sessionStorage="${setting.sessionStorage}" data-reload="${reload}" ${execOnChange} name="${setting.key}" tabindex="-1" data-loading>`;
    for (const option of setting.options) {
        const stateJson =
            typeof option.value === "string"
                ? option.value
                : JSON.stringify(option.value, null, 2);
        const optionValue = setting.sessionStorage
            ? btoa(stateJson)
            : option.value;
        markup += `<option value="${optionValue}">${option.title}</option>`;
    }
    markup += `</select>`;
    return markup;
}

/**
 * @param LinkSettings - The setting to generate markup for.
 * @returns Returns the generated markup as a string.
 */
function generateOptionMarkupForLink(setting: LinkSettings): string {
    const description = setting.description
        ? `<p>${setting.description}</p>`
        : "";

    let markup = `${setting.title} ${description}<ul>`;
    for (const option of setting.options) {
        markup += `<li><a href="${option.href}" tabindex="-1">${option.title}</a></li>`;
    }
    markup += `</ul>`;
    return markup;
}

/**
 * @param setting - The setting to generate markup for.
 * @returns Returns the generated markup as a string.
 */
function generateOptionMarkup(setting: Settings): string {
    switch (setting.type) {
        case "select":
            return generateOptionMarkupForSelect(setting);
        case "links":
            return generateOptionMarkupForLink(setting);
        case "text":
            settingsNodes.push(textElement.createElement(setting));
            break;
        case "scenario":
            settingsNodes.push(scenarioElement.createElement(setting));
    }
    return "";
}

/**
 * Determines if an object that is either a {@link Mock} or {@link Settings}, in
 * fact is {@link Mock}.
 *
 * @param userSettingsOrMock - settings or mock to check
 * @returns True if the object is a {@link Mock}, false otherwise.
 */
function isMock(
    userSettingsOrMock: Settings | Mock,
): userSettingsOrMock is Mock {
    return (
        "responses" in userSettingsOrMock ||
        "defaultResponse" in userSettingsOrMock
    );
}

/**
 * Get the first cookie from a mock matcher.
 *
 * @param matcher -The mock matcher to search.
 * @returns An object with a `key` and `value`
 * corresponding to the first cookie found in the matcher.
 */
function getFirstCookie(matcher: MockMatcher): { key: string; value: string } {
    const entries = Object.entries(matcher.request.cookies ?? {});
    const [key, value] = entries[0];
    return { key, value };
}

/**
 * Generate a devindex entry directly from a mock, by utilising the `meta.title`
 * and `responses[i].response.label` properties to get humanly readable strings.
 *
 * @param mock - The mock to get an entry from.
 * @returns The entry generated from this mock.
 */
async function entryFromMock(mock: Mock): Promise<Settings> {
    if (!mock.responses || mock.responses.length === 0) {
        throw new Error(
            "Mock must have at least one response to generate entry from.",
        );
    }
    const { key } = getFirstCookie(mock.responses[0]);
    const title = mock.meta?.title ?? key;
    const defaultResponse = await evaluateMock(mock.defaultResponse);
    const defaultEntry = {
        title: defaultResponse.label ?? "Default",
        value: "default",
    };
    const responses = await Promise.all(
        mock.responses.map(async (entry) => {
            const { value } = getFirstCookie(entry);
            const response = await evaluateMock(entry.response);

            return {
                title: response.label ?? value,
                value,
            };
        }),
    );

    return {
        type: "select",
        key,
        title,
        options: [defaultEntry, ...responses],
    };
}

/**
 * Restore sessionStorage for select settings with `sessionStorage` enabled
 * from the value stored in the cookie.
 *
 * @param settings - All settings.
 */
async function restoreSessionStorage(settings: Settings[]): Promise<void> {
    const sessionSettings = settings.filter((it): it is SelectSettings => {
        const isSelect = it.type === undefined || it.type === "select";
        return isSelect && Boolean(it.sessionStorage);
    });
    await Promise.all(
        sessionSettings.map(async (setting) => {
            const cookie = await cookieStore.get(setting.key);
            if (cookie?.value) {
                sessionStorage.setItem(setting.key, atob(cookie.value));
            }
        }),
    );
}

const defaultSetting = {
    type: "select" as const,
};

const defaultOptions: MenuOptions = {
    position: "left",
};

/**
 * @param userSettingsAndMocks - An array of user settings and/or mocks to generate the menu from.
 */
export default async function (
    userSettingsAndMocks: Array<Settings | Mock>,
    menuOptions?: MenuOptions,
): Promise<void> {
    const options = { ...defaultOptions, ...menuOptions };

    /* Client CSS */
    document.head.insertAdjacentHTML("beforeend", `<style>${styling}</style>`);
    document.body.insertAdjacentHTML(
        "beforeend",
        `
        ${textElement.template}
        ${scenarioElement.template}
     `,
    );

    let settingsMarkup = "";
    const userSettings = await Promise.all(
        userSettingsAndMocks.map(async (userSettingOrMock) => {
            return isMock(userSettingOrMock)
                ? entryFromMock(userSettingOrMock)
                : userSettingOrMock;
        }),
    );
    await restoreSessionStorage(userSettings);
    for (const userSetting of userSettings) {
        const setting: Settings = { ...defaultSetting, ...userSetting };
        settingsMarkup += generateOptionMarkup(setting);
    }

    /* Markup */
    document.body.insertAdjacentHTML(
        "beforeend",
        `
    <div class="secret-menu${options.position === "right" ? " secret-menu--right" : ""}" aria-hidden="true">
        <button type="button" class="toggle" tabindex="-1" onclick="toggleMenu()">
            <span></span>
            <span></span>
            <span></span>
            <span class="sr-only">Hemlig meny</span>
        </button>
        <div class="menu">
            ${settingsMarkup}
        </div>
    </div>`,
    );

    const menu = document.querySelector(".menu");
    if (menu) {
        for (const node of settingsNodes) {
            menu.append(node);
        }
    }

    /* Client JS */
    const script = document.createElement("script");
    script.textContent = client;
    document.body.append(script);
}
