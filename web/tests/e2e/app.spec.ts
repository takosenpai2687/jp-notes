import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { getCatalog, getQuiz } from "../../src/lib/content";
import { gradeQuiz } from "../../src/lib/models";

const origin = "http://127.0.0.1:3108";
const catalog = getCatalog();
const quiz = getQuiz(catalog.quizzes.find((item) => item.level === "N5")!.id)!;

test("analytics is opt-in and initializes only once across client navigations", async ({ page }) => {
  const measurementId = process.env.NEXT_PUBLIC_GA_ID?.trim();
  let scriptLoads = 0;
  await page.route("https://www.googletagmanager.com/**", async (route) => {
    scriptLoads++;
    await route.fulfill({ contentType: "application/javascript", body: "" });
  });
  await page.route(/https:\/\/[^/]*google-analytics\.com\//, (route) => route.abort());
  await page.goto("/");
  await expect(page.locator("#main-content")).toBeVisible();
  if (measurementId) {
    await expect(page.locator("script#tako-ga-loader")).toHaveAttribute(
      "src", `https://www.googletagmanager.com/gtag/js?id=${measurementId}`,
    );
    await expect.poll(() => page.evaluate(() => JSON.stringify(Reflect.get(window, "dataLayer")))).toContain(
      JSON.stringify({
        0: "config", 1: measurementId,
        2: { allow_google_signals: false, allow_ad_personalization_signals: false },
      }),
    );
    await expect.poll(() => scriptLoads).toBe(1);
  }
  await page.getByRole("link", { name: "笔记森林，N5" }).click();
  await expect(page).toHaveURL(/\/notes\?level=N5$/);
  await page.goBack();
  await expect(page).toHaveURL(`${origin}/`);
  await expect(page.locator("script#tako-ga-init")).toHaveCount(measurementId ? 1 : 0);
  await expect(page.locator("script#tako-ga-loader")).toHaveCount(measurementId ? 1 : 0);
  expect(scriptLoads).toBe(measurementId ? 1 : 0);
  if (measurementId) {
    const configCount = await page.evaluate(() => {
      const entries: unknown[] = Reflect.get(window, "dataLayer");
      return entries.filter((entry) => typeof entry === "object" && entry !== null && "0" in entry && entry[0] === "config").length;
    });
    expect(configCount).toBe(1);
  } else {
    expect(await page.evaluate(() => "dataLayer" in window)).toBe(false);
  }
});

test("blocked analytics does not prevent learning navigation", async ({ page }) => {
  test.skip(!process.env.NEXT_PUBLIC_GA_ID?.trim(), "Analytics is not configured.");
  await page.route(/https:\/\/(www\.googletagmanager\.com|[^/]*google-analytics\.com)\//, (route) => route.abort());
  await page.goto("/");
  await page.getByRole("link", { name: "语法试炼，N5" }).click();
  await expect(page).toHaveURL(/\/quiz\?level=N5$/);
  await expect(page.locator(".lesson-card")).not.toHaveCount(0);
});



test("guest can skip, go back, select any question, resume, submit and see saved best", async ({ page }) => {
  await page.goto(`/quiz/${quiz.id}`);
  await expect(page.locator(".question-card")).toBeVisible();
  await page.getByRole("button", { name: "先跳过" }).click();
  await expect(page.locator(".question-topline b")).toHaveText("02");
  await page.getByRole("button", { name: "上一题" }).click();
  await expect(page.locator(".question-topline b")).toHaveText("01");
  await page.locator(".quiz-option").nth(quiz.questions[0].answer).click();
  await expect(page.getByText("答对啦，就是这样！")).toBeVisible();
  await expect(page.locator(".quiz-option").first()).toBeDisabled();
  await page.reload();
  await expect(page.getByText("已接上上次的小脚步，之前的选择都在。")).toBeVisible();
  await expect(page.locator(".option-correct")).toHaveCount(1);
  await page.locator(".quiz-map-card .question-dot").last().click();
  await expect(page.locator(".question-topline b")).toHaveText(String(quiz.count).padStart(2, "0"));
  await page.getByRole("button", { name: "完成挑战", exact: true }).click();
  await expect(page.getByText(new RegExp(`还有 ${quiz.count - 1} 道题留白`))).toBeVisible();
  await page.getByRole("button", { name: "确认提交" }).click();
  await expect(page.getByText("成绩已保存在此浏览器", { exact: true })).toBeVisible();
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("tako-jp:guest:v1")!));
  expect(stored.attempts).toHaveLength(1);
  expect(stored.attempts[0].correct).toBe(1);
  expect(stored.attempts[0].answered).toBe(1);
  expect(stored.attempts[0].answers.filter((value: number | null) => value === null)).toHaveLength(quiz.count - 1);
  await page.getByRole("button", { name: "回看题目与解析" }).click();
  await expect(page.getByText(/这道题留下了空白/)).toBeVisible();
  await page.goto("/quiz?level=N5");
  const lesson = page.locator(".lesson-card").filter({ hasText: quiz.title }).first();
  await expect(lesson.locator(".record-best")).toContainText(`${Math.round(100 / quiz.count)}%`);
  await expect(lesson.locator(".record-last")).toContainText("上次");
  await page.goto("/records");
  await expect(page.locator(".record-row")).toHaveCount(1);
  await page.reload();
  await expect(page.locator(".record-row")).toHaveCount(1);
});

test("breadcrumbs return home from each section and JP uses the same upright typeface", async ({ page }) => {
  for (const route of ["/quiz?level=N5", `/quiz/${quiz.id}`, "/notes?level=N5", `/notes/${catalog.notes[0].id}`, "/exams", "/vocabulary", "/records"]) {
    await page.goto(route);
    await page.getByRole("navigation", { name: "面包屑" }).getByRole("link", { name: "返回主页" }).click();
    await expect(page).toHaveURL(`${origin}/`);
  }
  const wordmark = page.locator(".sidebar .tako-wordmark");
  const jp = wordmark.locator(".logo-jp");
  await expect(jp).toHaveText("JP");
  const styles = await jp.evaluate((el) => {
    const jpStyle = getComputedStyle(el);
    const parentStyle = getComputedStyle(el.parentElement!);
    return {
      family: jpStyle.fontFamily, parentFamily: parentStyle.fontFamily, style: jpStyle.fontStyle,
      size: parseFloat(jpStyle.fontSize), parentSize: parseFloat(parentStyle.fontSize),
      color: jpStyle.color, parentColor: parentStyle.color, transform: jpStyle.transform,
    };
  });
  expect(styles.family).toBe(styles.parentFamily);
  expect(styles.style).toBe("normal");
  expect(styles.size).toBeLessThan(styles.parentSize);
  expect(styles.color).not.toBe(styles.parentColor);
  expect(styles.transform).toBe("none");
});



test("registration requires matching password confirmation and clears it when switching modes", async ({ page }) => {
  let submissions = 0;
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/api/auth/register") submissions++;
  });
  await page.goto("/");
  await page.locator(".account-button").click();
  await expect(page.getByLabel("确认密码", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "还没有护照？免费注册" }).click();
  const confirmation = page.getByLabel("确认密码", { exact: true });
  await page.getByLabel("用户名", { exact: true }).fill("confirm_test");
  await page.getByLabel(/密码 至少/).fill("a-strong-test-password");
  await expect(confirmation).toHaveAttribute("type", "password");
  await expect(confirmation).toHaveAttribute("autocomplete", "new-password");
  const submit = page.getByRole("button", { name: "创建账号，开启旅程" });
  await submit.click();
  expect(await confirmation.evaluate((el: HTMLInputElement) => el.validity.valueMissing)).toBe(true);
  await confirmation.fill("a-different-password");
  await submit.click();
  await expect(page.getByRole("alert")).toHaveText("两次输入的密码不一致，请重新确认。");
  await expect(confirmation).toHaveAttribute("aria-invalid", "true");
  await confirmation.fill("a-strong-test-password");
  await page.getByLabel(/密码 至少/).fill("changed-test-password");
  await submit.click();
  await expect(page.getByRole("alert")).toBeVisible();
  expect(submissions).toBe(0);
  await page.getByRole("button", { name: "已经有护照？返回登录" }).click();
  await expect(confirmation).toHaveCount(0);
  await page.getByRole("button", { name: "还没有护照？免费注册" }).click();
  await expect(confirmation).toHaveValue("");
  await expect(page.getByRole("alert")).toHaveCount(0);
  await confirmation.fill("temporary-confirmation");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.locator(".account-button").click();
  await expect(confirmation).toHaveValue("");
  for (const width of [1440, 768, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(confirmation).toBeVisible();
    await expect(submit).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
});

test("register, merge guest records idempotently, logout, login, and isolate accounts", async ({ page, browser }) => {
  const attempt = gradeQuiz(quiz, {
    id: randomUUID(), quizId: quiz.id, version: quiz.version,
    answers: quiz.questions.map((item) => item.answer), durationSeconds: 42, completedAt: new Date().toISOString(),
  });
  await page.addInitScript((value) => localStorage.setItem("tako-jp:guest:v1", JSON.stringify(value)), { attempts: [attempt], reads: [] });
  await page.goto("/");
  await expect(page.locator(".island-card")).toHaveCount(4);
  await page.evaluate(() => document.fonts.ready);
  await page.locator(".account-button").click();
  await page.getByRole("button", { name: "还没有护照？免费注册" }).click();
  const username = `tako_${randomUUID().slice(0, 8)}`;
  await page.getByLabel("用户名", { exact: true }).fill(username);
  await page.getByLabel(/密码 至少/).fill("a-strong-test-password");
  await page.getByLabel("确认密码", { exact: true }).fill("a-strong-test-password");
  await page.getByRole("button", { name: "创建账号，开启旅程" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  let response = await page.request.get("/api/progress");
  expect((await response.json()).attempts).toHaveLength(1);
  const cookie = (await page.context().cookies()).find((item) => item.name === "tako-session")!;
  expect(cookie.httpOnly).toBe(true);
  const imported = await page.request.post("/api/progress", { headers: { Origin: origin }, data: { type: "import", attempts: [attempt], reads: [] } });
  expect((await imported.json()).imported).toBe(0);
  const forged = await page.request.post("/api/progress", { headers: { Origin: origin }, data: {
    type: "attempt", attempt: { ...attempt, id: randomUUID(), answers: Array(quiz.count).fill(null), correct: quiz.count, percent: 100 },
  } });
  expect((await forged.json()).attempt.percent).toBe(0);
  await page.reload();
  await expect(page.locator(".account-button")).toContainText(username);
  await page.locator(".account-button").click();
  await page.getByRole("button", { name: "退出账号，切换游客" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  expect((await page.request.get("/api/progress")).status()).toBe(401);
  await page.locator(".account-button").click();
  await page.getByLabel("用户名", { exact: true }).fill(username);
  await page.getByLabel(/密码 至少/).fill("a-strong-test-password");
  await page.getByRole("button", { name: "登录，继续探索", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  response = await page.request.get("/api/progress");
  expect((await response.json()).attempts).toHaveLength(2);
  const other = await browser.newContext();
  const otherRequest = other.request;
  const registered = await otherRequest.post(`${origin}/api/auth/register`, { headers: { Origin: origin }, data: { username: `other_${randomUUID().slice(0, 8)}`, password: "another-test-password" } });
  expect(registered.ok()).toBe(true);
  expect((await (await otherRequest.get(`${origin}/api/progress`)).json()).attempts).toHaveLength(0);
  expect((await otherRequest.post(`${origin}/api/progress`, { headers: { Origin: "https://not-our-site.invalid" }, data: { type: "attempt", attempt } })).status()).toBe(403);
  expect((await otherRequest.post(`${origin}/api/progress`, { headers: { Origin: origin }, data: { type: "attempt", attempt: { ...attempt, version: "stale" } } })).status()).toBe(409);
  await other.close();
});

test("corrupt draft is reported without being silently overwritten", async ({ page }) => {
  const key = `tako-jp:draft:guest:${quiz.id}`;
  await page.addInitScript((storageKey) => localStorage.setItem(storageKey, "{broken"), key);
  await page.goto(`/quiz/${quiz.id}`);
  await expect(page.locator(".sync-warning")).toBeVisible();
  await expect(page.locator(".quiz-option").first()).toBeDisabled();
  expect(await page.evaluate((storageKey) => localStorage.getItem(storageKey), key)).toBe("{broken");
  await page.locator(".sync-warning").getByRole("button", { name: "重新开始" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "重新开始", exact: true }).click();
  await expect(page.locator(".quiz-option").first()).toBeEnabled();
});

test("responsive layouts fit the viewport, mobile logo and navigation work", async ({ page }, testInfo) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [390, 768, 1199, 1200, 1440, 1920]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const route of ["/", "/quiz?level=N5", `/quiz/${quiz.id}`, "/notes?level=N5", `/notes/${catalog.notes[1].id}`, "/records"]) {
      await page.goto(route);
      await expect(page.locator("#main-content")).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      if (route === "/notes?level=N5") {
        await expect(page.locator(".notes-preview")).toBeVisible({ visible: width >= 1200 });
        await page.evaluate(() => document.fonts.ready);
        await page.screenshot({ path: testInfo.outputPath(`notes-${width}.png`), fullPage: true, animations: "disabled" });
      }
    }
    await page.goto("/");
    const logo = page.locator(width <= 760 ? ".mobile-brand .tako-wordmark" : ".sidebar .tako-wordmark");
    const logoSizes = await logo.evaluate((el) => ({
      tako: parseFloat(getComputedStyle(el).fontSize),
      jp: parseFloat(getComputedStyle(el.querySelector(".logo-jp")!).fontSize),
    }));
    expect(logoSizes.jp).toBeLessThan(logoSizes.tako);
    await page.screenshot({ path: testInfo.outputPath(`home-${width}.png`), fullPage: true, animations: "disabled" });
    if (width === 390) {
      await expect(page.locator(".topbar .tako-logo")).toBeVisible();
      await page.getByRole("button", { name: "打开导航" }).click();
      await page.getByRole("dialog").getByRole("link", { name: "学习足迹" }).click();
      await expect(page).toHaveURL(/\/records$/);
    }
  }
});
