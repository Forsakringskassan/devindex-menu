/* global cookieStore, document, window, location */
import menu from "../menu.ts";

/* eslint-disable-next-line unicorn/no-global-object-property-assignment -- technical debt */
window.callFunction = function () {
    location.replace("#function-called");
};

menu([
    {
        key: "simple-option",
        title: "Simple option with a selected default value",
        options: [
            { title: "Default mock", value: "default" },
            { title: "Special mock", value: "special" },
        ],
    },
    {
        key: "slow-load",
        title: "Delay",
        reloadOnChange: true,
        options: [
            { title: "Normal loading", value: false },
            { title: "Slow loading", value: true },
        ],
    },
    {
        key: "exec-logic",
        title: "Menu with function call",
        description: "Calls a function on change.",
        execOnChange: "callFunction",
        reloadOnChange: false,
        options: [
            { title: "Option A", value: false },
            { title: "Option B", value: true },
        ],
    },
    {
        key: "option-session",
        title: "Save to session",
        sessionStorage: true,
        options: [
            { title: "Option A", value: { foo: "bar" } },
            { title: "Option B", value: { bar: "foo" } },
        ],
    },
    {
        key: "custom-text",
        title: "Text field",
        description: "Input field for text.",
        type: "text",
    },
    {
        type: "links",
        title: "Helpful links",
        options: [
            {
                title: "Sub page",
                href: "/foo",
            },
            {
                title: "Hashmode link",
                href: "/#/view",
            },
        ],
    },
    {
        key: "scenario1",
        type: "scenario",
        title: "Scenario 1",
        description: "A dummy scenario for testing.",
        cookies: {
            a: "b",
            foo: "bar",
            "slow-load": undefined,
        },
    },
]);

const getCookies = async function getCookies() {
    const cookies = await cookieStore.getAll();
    return Object.fromEntries(
        cookies.map(({ name, value }) => [name, decodeURIComponent(value)]),
    );
};

const updateCookiesDisplay = async () => {
    const cookiesElement = document.querySelector("#cookies");
    if (cookiesElement) {
        cookiesElement.textContent = JSON.stringify(
            await getCookies(),
            null,
            2,
        );
    }
};

void updateCookiesDisplay();
setInterval(updateCookiesDisplay, 2000);
