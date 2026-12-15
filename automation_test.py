"""
E-Computer Care - UI automation for the registration and login modules.

Setup (run once in the VS Code terminal):
    pip install playwright
    playwright install chromium

Run (or press the Run button / F5 in VS Code):
    python automation_test.py                  # headless, uses e-computer-care.html next to this file
    python automation_test.py --headed --slowmo 300
    python automation_test.py --url https://your-hosted-link

Each test runs in a fresh browser context, so every test starts with clean data.
Failed tests save a screenshot to ./screenshots and the script exits with code 1.
"""
import argparse
import sys
import time
import traceback
from datetime import date, timedelta
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

HERE = Path(__file__).resolve().parent
ADMIN = ("admin@ecomputercare.com", "Admin@123")
TECH = ("tech@ecomputercare.com", "Tech@1234")
PASSWORD = "Student@123"
TIMEOUT = 5000


# ---------- helpers ----------
def unique_email(tag="user"):
    return f"{tag}.{int(time.time() * 1000)}@example.com"


def open_tab(page, name):
    page.click(f'button[data-tab="{name}"]')


def register(page, name="Juan Dela Cruz", email=None, phone="09171234567",
             role="customer", password=PASSWORD, confirm=None):
    email = email or unique_email()
    open_tab(page, "register")
    page.fill("#rn", name)
    page.fill("#re", email)
    page.fill("#rp", phone)
    page.select_option("#rr", role)
    page.fill("#rw", password)
    page.fill("#rc", confirm if confirm is not None else password)
    page.click('#regForm button[type="submit"]')
    return email


def login(page, email, password):
    open_tab(page, "login")
    page.fill("#le", email)
    page.fill("#lw", password)
    page.click('#logForm button[type="submit"]')


def logout(page):
    page.click("button[data-logout]")
    expect(page.locator("#logForm")).to_be_visible()


def book(page, day, slot="09:00", device="Acer Aspire 5", issue="Laptop will not boot"):
    page.fill("#bd", device)
    page.fill("#bi", issue)
    page.fill("#bt", day)
    page.select_option("#bl", slot)
    page.click('#bookForm button[type="submit"]')


def tomorrow():
    return (date.today() + timedelta(days=1)).isoformat()


# ---------- registration tests ----------
def test_register_empty_form_shows_errors(page):
    open_tab(page, "register")
    page.click('#regForm button[type="submit"]')
    expect(page.locator("#e-rn")).to_have_text("Enter your full name.")
    expect(page.locator("#e-re")).to_have_text("Enter a valid email address.")
    expect(page.locator("#e-rw")).to_contain_text("8+ characters")


def test_register_rejects_weak_password(page):
    register(page, password="abc")
    expect(page.locator("#e-rw")).to_contain_text("8+ characters")


def test_register_rejects_password_mismatch(page):
    register(page, confirm="Different@123")
    expect(page.locator("#e-rc")).to_contain_text("match")


def test_register_customer_success(page):
    register(page, name="Maria Santos")
    expect(page.locator("h2").first).to_have_text("Hello, Maria")
    expect(page.locator(".role")).to_have_text("customer")


def test_register_technician_success(page):
    register(page, name="Pedro Reyes", role="technician")
    expect(page.locator("h2").first).to_have_text("Technician dashboard")


def test_register_rejects_duplicate_email(page):
    email = register(page)
    expect(page.locator(".role")).to_be_visible()
    logout(page)
    register(page, email=email)
    expect(page.locator("#e-re")).to_contain_text("already registered")


# ---------- login tests ----------
def test_login_empty_fields(page):
    page.click('#logForm button[type="submit"]')
    expect(page.locator("#e-le")).to_contain_text("valid email")
    expect(page.locator("#e-lw")).to_contain_text("Enter your password")


def test_login_wrong_password(page):
    login(page, ADMIN[0], "WrongPass1")
    expect(page.locator("#e-lw")).to_contain_text("incorrect")


def test_login_unknown_email(page):
    login(page, "nobody@example.com", PASSWORD)
    expect(page.locator("#e-lw")).to_contain_text("incorrect")


def test_login_admin_goes_to_admin_dashboard(page):
    login(page, *ADMIN)
    expect(page.locator("h2").first).to_have_text("Administrator dashboard")
    expect(page.locator(".role")).to_have_text("admin")


def test_login_technician_goes_to_technician_dashboard(page):
    login(page, *TECH)
    expect(page.locator("h2").first).to_have_text("Technician dashboard")


def test_registered_user_can_log_in_again(page):
    email = register(page)
    logout(page)
    login(page, email, PASSWORD)
    expect(page.locator(".role")).to_have_text("customer")


def test_logout_returns_to_login(page):
    login(page, *ADMIN)
    logout(page)


def test_lockout_after_five_failed_attempts(page):
    for _ in range(5):
        login(page, ADMIN[0], "WrongPass1")
        expect(page.locator("#e-lw")).to_contain_text("incorrect")
    login(page, ADMIN[0], ADMIN[1])
    expect(page.locator("#e-lw")).to_contain_text("Too many attempts")


# ---------- booking and role workflow ----------
def test_customer_can_book_a_service(page):
    register(page)
    book(page, tomorrow())
    card = page.locator(".req").first
    expect(card).to_contain_text("Acer Aspire 5")
    expect(card.locator(".pill")).to_have_text("Pending")


def test_booked_slot_is_disabled(page):
    register(page)
    book(page, tomorrow(), slot="09:00")
    expect(page.locator(".req")).to_have_count(1)
    page.fill("#bt", tomorrow())
    expect(page.locator('#bl option[value="09:00"]')).to_be_disabled()


def test_admin_assigns_technician_and_customer_is_notified(page):
    email = register(page)
    book(page, tomorrow())
    expect(page.locator(".req")).to_have_count(1)
    logout(page)

    login(page, *ADMIN)
    page.select_option("select[data-assign]", label="Demo Technician")
    expect(page.locator("select[data-status]").first).to_have_value("Confirmed")
    logout(page)

    login(page, email, PASSWORD)
    page.click("button[data-bell]")
    expect(page.locator("main")).to_contain_text("is assigned to your")


TESTS = [(n, f) for n, f in globals().items() if n.startswith("test_") and callable(f)]


# ---------- runner ----------
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", default=(HERE / "e-computer-care.html").as_uri())
    ap.add_argument("--headed", action="store_true", help="show the browser window")
    ap.add_argument("--slowmo", type=int, default=0, help="delay each action (ms)")
    args = ap.parse_args()

    shots = HERE / "screenshots"
    shots.mkdir(exist_ok=True)
    results = []

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=not args.headed, slow_mo=args.slowmo)
        for name, fn in TESTS:
            ctx = browser.new_context(viewport={"width": 1280, "height": 800})
            ctx.set_default_timeout(TIMEOUT)
            page = ctx.new_page()
            try:
                page.goto(args.url)
                expect(page.locator("#logForm")).to_be_visible()
                fn(page)
                results.append((name, True, ""))
                print(f"PASS  {name}")
            except Exception as exc:
                page.screenshot(path=str(shots / f"{name}.png"), full_page=True)
                results.append((name, False, str(exc).strip().splitlines()[0]))
                print(f"FAIL  {name}\n      {results[-1][2]}")
                if "-v" in sys.argv:
                    traceback.print_exc()
            finally:
                ctx.close()
        browser.close()

    passed = sum(1 for _, ok, _ in results if ok)
    print(f"\n{passed}/{len(results)} tests passed")
    sys.exit(0 if passed == len(results) else 1)


if __name__ == "__main__":
    main()
