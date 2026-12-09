const THIRTY_DAYS_IN_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * @param {string} cookieName
 * @param {string} cookieValue
 * @returns {Promise<void>}
 */
async function setCookie(cookieName, cookieValue) {
    await cookieStore.set({
        name: cookieName,
        value: cookieValue,
        path: "/",
        expires: Date.now() + THIRTY_DAYS_IN_MS,
    });
}

/**
 * @param {string} cookieName
 * @returns {Promise<string | undefined>}
 */
async function getCookie(cookieName) {
    const cookie = await cookieStore.get(cookieName);
    if (!cookie?.value) {
        return undefined;
    }
    return decodeURIComponent(cookie.value);
}

{
    /** @type {NodeListOf<HTMLSelectElement>} */
    const selections = document.querySelectorAll(".secret-menu select");
    for (const select of selections) {
        /* eslint-disable-next-line unicorn/prefer-await, unicorn/prefer-top-level-await -- injected as a classic script, top-level await is not available */
        getCookie(select.name).then((cookieValue = "default") => {
            select.value = cookieValue;
            delete select.dataset.loading;
        });

        select.addEventListener("change", async function (event) {
            const element = event.target;
            const useSessionStorage = element.dataset.sessionstorage === "true";

            /* update sessionStorage synchronously, it does not depend on the cookie */
            if (useSessionStorage) {
                const sessionKey = element.id;
                if (element.value) {
                    const value = atob(element.value);

                    console.log(
                        `Laddar sessionstorage ${sessionKey} med \n ${value}`,
                    );
                    sessionStorage.setItem(sessionKey, value);
                } else {
                    console.log(`Tömmer sessionstorage`);
                    sessionStorage.removeItem(sessionKey);
                }
            }

            await setCookie(element.name, element.value);

            if (element.dataset.execOnChange) {
                window[element.dataset.execOnChange]();
            }

            if (element.dataset.reload === "true" || useSessionStorage) {
                location.reload(true);
            }
        });
    }

    /* Forcerar att sidan laddas om, även när länken är av typen: /#/granska/8 */
    /** @type {NodeListOf<HTMLAnchorElement>} */
    const links = document.querySelectorAll(".secret-menu ul li a");
    for (const link of links) {
        if (link.getAttribute("href").startsWith("/#")) {
            /**
             * @param {MouseEvent} event
             */
            link.addEventListener("click", function (event) {
                event.preventDefault();
                window.location.assign(event.target.getAttribute("href"));
                setTimeout(() => {
                    console.log("Reload after click on hash-link.");
                    location.reload();
                }, "500");
            });
        }
    }
}

function toggleMenu() {
    const menu = document.querySelector(".secret-menu");
    menu.classList.toggle("open");
}

/* eslint-disable-next-line unicorn/no-global-object-property-assignment -- technical debt */
window.toggleMenu = toggleMenu;
