/* eslint-disable @typescript-eslint/no-non-null-assertion -- disable */
import { ElementIdService } from "@fkui/logic";
import { type TextSettings, ONE_MONTH_IN_SECONDS } from "../menu";

const template = `
<template id="devindex-text">
    <label for="devindex-text-input">dummy-label</label>
    <span><!-- description --></span>
    <br />
    <input type="text" id="devindex-text-input" tabindex="-1"></input>
</template>
`;

function createElement(setting: TextSettings): DocumentFragment {
    const template: HTMLTemplateElement =
        document.querySelector("#devindex-text")!;
    const clone = document.importNode(template.content, true);

    const label = clone.querySelector("label")!;
    const description = clone.querySelector("span")!;
    const input = clone.querySelector("input")!;

    const id = ElementIdService.generateElementId();

    input.name = setting.key;
    input.id = id;
    input.dataset.loading = "";

    void cookieStore.get(input.name).then((cookie) => {
        input.value = cookie?.value ? decodeURIComponent(cookie.value) : "";
        delete input.dataset.loading;
    });

    input.addEventListener("input", () => {
        void cookieStore.set({
            name: input.name,
            value: encodeURIComponent(input.value),
            path: "/",
            expires: Date.now() + ONE_MONTH_IN_SECONDS * 1000,
        });
    });

    label.textContent = setting.title;
    label.setAttribute("for", id);

    if (setting.description) {
        description.textContent = setting.description;
    } else {
        description.remove();
    }

    return clone;
}

export default { createElement, template };
