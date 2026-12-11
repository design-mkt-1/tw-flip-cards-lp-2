"""Campaign check for the NL redirect landing, called by tools/smoke.py.

Plays the game to the win and proves the offer pop-up opens by itself,
carries the CTA, and closes on Escape. Not served (pages.yml and handoff.py
both drop campaign/smoke.py).
"""


def check(page, where, lang):
    tag = f"[{where} {lang}]"
    for _ in range(6):
        if page.locator("#cmp-offer[open]").count():
            break
        cards = page.locator(".cmp-cell:not([data-taken]) .cmp-card")
        if cards.count() == 0:
            break
        cards.first.click()
        page.wait_for_timeout(700)
    page.wait_for_timeout(2600)

    opened = page.locator("#cmp-offer[open]").count() == 1
    assert opened, f"{tag} the offer pop-up did not open after the win"
    assert page.locator("#cmp-offer .cmp-offer__cta").is_visible(), f"{tag} the pop-up CTA is not visible"
    opens = page.locator(".cmp-cell[data-opened]").count()
    assert opens in (4, 5), f"{tag} the win came after {opens} opens, not 4 or 5"
    wins = page.locator(".cmp-cell[data-win]").count()
    assert wins == 3, f"{tag} {wins} winning cards, not 3"

    page.keyboard.press("Escape")
    page.wait_for_timeout(400)
    assert page.locator("#cmp-offer[open]").count() == 0, f"{tag} Escape did not close the pop-up"
    assert page.locator("#cmp-claim").is_visible(), f"{tag} the claim button is not visible after closing"
