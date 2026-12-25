# Selenium + Java + TestNG: Cheat Sheet

> Read top to bottom to rebuild the framework. **Say it** lines are interview answers.

## 1. Project structure

```text
selenium-java-testng/
├── pom.xml
└── src/
    ├── main/java/com/demoshop/        REUSABLE FRAMEWORK CODE
    │   ├── config/      ConfigManager
    │   ├── driver/      DriverFactory (creates), DriverManager (one per thread)
    │   ├── components/  BaseComponent (driver, wait, actions), HeaderComponent
    │   └── pages/       BasePage (a component + header), LoginPage, ProductsPage ...
    ├── main/resources/config/         qa.properties, uat.properties
    └── test/java/com/demoshop/        TESTS
        ├── base/        BaseTest (browser setup, loginAsShopper)
        └── tests/       LoginPageTest, HeaderTest ...
```

**Who does what:** test = steps and asserts. Page = locators and actions. BaseComponent = Selenium calls and waits. DriverManager = browser.

- Has `@Test` or directly supports a test class → `test`. Reusable tool → `main`. Tests can use `main`; `main` cannot use tests.
- **Say it:** "Everything in `src/test/java` is fine for one project. If several teams share the framework, I put reusable code in `src/main/java` so it can be published as a JAR."

## 2. Git

**Flow for every task:** branch → code → test → commit → push → PR → review → merge

| Step | Command |
|---|---|
| New branch | `git switch -c feature/name` |
| Stage, then look | `git add .` then `git status` |
| Commit | `git commit -m "feat: what I did"` |
| First push | `git push -u origin feature/name` |
| Open PR | `gh pr create --base main --title "..." --body "..."` |
| Merge | `gh pr merge <number> --squash --delete-branch` |

- Commit = save on laptop. Push = send to GitHub. `origin` = short name for the GitHub repo.
- `.gitignore` comes **before** the first commit: `.env`, `target/`, `.idea/`, `node_modules/`, reports.
- `AM` in `git status --short` = you changed the file after staging it. Run `git add` again.
- Git tracks files, not empty folders.
- **Say it (password pushed by mistake):** "First I revoke or change it, because it is already exposed. Then I clean the Git history and move it to a secrets store."
- **Say it (rebase):** "It rewrites history, so I never rebase a shared branch. Only my own."

## 3. Maven: `pom.xml` is 4 boxes

1. **Who am I:** groupId, artifactId, version
2. **Properties:** Java version and every library version, in one place
3. **Dependencies:** libraries my code uses (Selenium, TestNG)
4. **Plugins:** tools Maven uses. Compiler = compiles. **Surefire = runs the tests.**

- `mvn clean test` must run in the folder that has `pom.xml`.
- `test` scope = only `src/test/java` can use it. TestNG is `test`; Selenium is not, because pages and drivers live in `main`.
- **Say it (why fix plugin versions):** "Otherwise Maven picks a default, and my laptop and CI can behave differently."
- **Trap:** `BUILD SUCCESS` with `No tests to run` means nothing was tested. Check the `Tests run:` count.
- Reading errors: start at the **first** `[ERROR]` line.

## 4. Multi-environment config

**Idea:** same code, different address. One setting picks the file.

```bash
mvn clean test                  # QA (default)
mvn clean test -Denv=uat        # UAT
mvn clean test -Dbrowser=edge   # override any single value
```

**Lookup order:** command line `-D` → properties file → error

```java
String env = System.getProperty("env", "qa");              // pick the file
String value = System.getProperty(key, PROPS.getProperty(key));  // -D wins over file
if (value == null) throw new IllegalArgumentException("No value for key: " + key);
```

| Design choice | Why |
|---|---|
| `static final PROPS = load()` | File is read once and shared |
| Private constructor | Nobody can write `new ConfigManager()` |
| Null check inside `get()` | One place protects every key |
| Error for wrong env or key | Fails at once with a clear reason |

- `System.getProperty` = values from `-D`. `PROPS.getProperty` = values from the file.
- **Say it:** "All config goes through one `get()` method. Command-line values override the environment file, so CI can change environment or browser without a code change. A missing key fails immediately."

## 5. Tests that can really fail

- **False positive** = a test that passes even when the feature is broken.
- Classic cause: `try/catch` with the assert only inside `catch`. No error means no assert, so it passes.
- Fix: `@Test(expectedExceptions = IllegalArgumentException.class)`
- Prefer `assertTrue(condition, "message with the actual value")` over `assertEquals(condition, true)`.
- **Say it:** "I make a new test fail on purpose once. If I break the condition and it still passes, it is useless."

## 6. Driver: Factory + Manager

- **DriverFactory creates** the browser. **DriverManager keeps** it, one per thread.
- Problem: `public static WebDriver driver` is shared by all tests. Test B overwrites Test A's browser, so parallel tests fail randomly.
- Fix: `ThreadLocal` = one locker per thread.

```java
private static final ThreadLocal<WebDriver> DRIVER = new ThreadLocal<>();

DRIVER.set(DriverFactory.createDriver());   // startDriver()
DRIVER.get();                               // getDriver(), error if null
driver.quit(); DRIVER.remove();             // quitDriver(), in this order
```

- `quit()` closes the browser. `remove()` empties the locker, so the next test on that thread does not get a dead driver.
- Unknown browser → throw an error. Never fall back to Chrome silently, or CI reports "tested on Edge" when it was not.
- Cleanup goes in `finally`: it runs even when an assert fails.
- Cleanup must not throw its own error, or it **hides the real one**.
- **Headless** = the browser runs without a window: `-Dheadless=true` adds `--headless=new` and a fixed window size. Use it in CI and while you work on the same machine. Use a visible browser to debug.
- Selenium Manager (built into Selenium) finds the browser driver. No manual ChromeDriver download.
- **Say it:** "The factory creates the browser and the manager stores it in a `ThreadLocal`. Each thread has its own driver, so parallel tests do not affect each other. After each test I call `quit()` and `remove()`."

## 7. BaseTest

- Every UI test needs start, open URL, quit. Write it **once**; tests just `extends BaseTest`.
- **One `@BeforeMethod`, one `@AfterMethod`.** Login is a helper method that a test calls when it needs it.

```java
public abstract class BaseTest {
    @BeforeMethod(alwaysRun = true)
    public void setUp()    { DriverManager.startDriver(); driver().get(ConfigManager.getBaseURL()); }

    @AfterMethod(alwaysRun = true)
    public void tearDown() { DriverManager.quitDriver(); }

    protected WebDriver driver() { return DriverManager.getDriver(); }   // method, NOT a field

    protected ProductsPage loginAsShopper() {
        return new LoginPage().loginAs(ConfigManager.getSecret("SHOPPER_USERNAME"),
                                       ConfigManager.getSecret("SHOPPER_PASSWORD"));
    }
}
```

- `@BeforeMethod` = before **every test**: fresh browser, tests do not affect each other. `@BeforeClass` = once per class: faster, but tests share cookies and state.
- `alwaysRun = true`: teardown runs even if setup fails; setup runs even when only one group is executed.
- **No `WebDriver driver` field.** TestNG makes **one object per class**, so parallel tests overwrite it. Tried it: field = 1 of 2 failed, method = 2 of 2 passed. Same reason: no page object in a field of a test class.
- **Q: Tests pass alone but fail in parallel. Why?** "Usually shared state, like a static driver or a driver field in the base class. I keep the driver in a `ThreadLocal` and always read it through a method."
- **Q: Where is authentication handled?** "In one method, `loginAsShopper()` in `BaseTest`. Tests call it when they need a logged-in user, so if login changes, I change one place."

## 8. BaseComponent, BasePage + waits

- **BaseComponent** holds the driver, the wait and every action. Only this class talks to Selenium directly.
- **BasePage** = a component that also has an address and a header. Every page waits until it is really loaded.

```java
public abstract class BaseComponent {
    protected final WebDriver driver;
    protected final WebDriverWait wait;          // created in the constructor, timeout from config

    protected WebElement waitForVisible(By l) { return wait.until(ExpectedConditions.visibilityOfElementLocated(l)); }
    protected void click(By l)                { wait.until(ExpectedConditions.elementToBeClickable(l)).click(); }
    protected void type(By l, String text)    { WebElement e = waitForVisible(l); e.clear(); e.sendKeys(text); }
    protected String getText(By l)            { return waitForVisible(l).getText(); }
    protected void hover(By l)                { new Actions(driver).moveToElement(waitForVisible(l)).perform(); }
}

public abstract class BasePage extends BaseComponent {
    protected BasePage(String path) {
        wait.until(ExpectedConditions.urlContains(path));
        wait.until(d -> "complete".equals(((JavascriptExecutor) d).executeScript("return document.readyState")));
    }
    public HeaderComponent getHeader() { return new HeaderComponent(); }
}
```

- **Why wait for `readyState`?** The URL can change before the page's scripts have loaded. An action sent too early may do nothing.

| Wait | Verdict |
|---|---|
| `Thread.sleep` | Always waits the full time, even if ready |
| Implicit | One global setting, only waits for the element to exist. Never mix with explicit |
| **Explicit** | Waits for a specific condition, continues as soon as it is met |

- Driver field is fine in a **page** (each test makes its own page object), not in `BaseTest` (one object shared by the class).
- `abstract` = must be extended (`BaseTest`, `BasePage`, `BaseComponent`). `final` + private constructor = cannot be extended or created (`ConfigManager`, `DriverFactory`, `DriverManager`).
- Abstract class, not interface: it has fields and a constructor. An interface cannot.
- **Q: How do you reduce flaky tests?** "Explicit waits in one base class, so every action waits for the right condition. Every page waits until it is loaded. No `Thread.sleep`, and each test gets its own browser and data."

### Locators: fixed and dynamic

| Locator | How to write it |
|---|---|
| **Fixed** (text known now) | `private final By` field |
| **Dynamic** (depends on a value) | `private` method that returns a `By` |

```java
// Fixed
private final By signInButton = By.cssSelector("[data-testid='login-submit']");

// Dynamic: one method covers every product (attribute name is an example)
private By productCard(String id) {
    return By.cssSelector("[data-product-id='" + id + "']");
}
public void openProduct(String id) { click(productCard(id)); }

// Dynamic by visible text: needs XPath, CSS cannot search by text
private By rowFor(String email) {
    return By.xpath("//tr[td[normalize-space()='" + email + "']]");
}
```

- `private` = tests cannot touch it. `final` = set once, cannot be changed by mistake.
- `driver` and `wait` in `BaseComponent` are `final` too: a page keeps one browser for its whole life. **Never `static`**, or parallel tests share them.
- `final` stops reassigning, not using: `driver.get(...)` still works.
- `final` variable = cannot be reassigned. Method = cannot be overridden. Class = cannot be extended.
- Id changes on every page load (`input-8f3a2`)? Use a stable attribute, or match the fixed part: `[id^='input-']`.
- **Say it:** "Fixed locators are `private final` fields. For dynamic ones I write a private method that takes a value and returns a `By`. `@FindBy` only accepts constant values, so I prefer `By`."

## 9. Page objects + secrets

- **Page object = private locators + public actions.** Asserts stay in the test.
- **An action returns the page you land on.** The test reads like the user's journey, and creates almost no page objects itself.

```java
public class LoginPage extends BasePage {
    // private final By locators ...
    public LoginPage() { super("/login"); }

    public ProductsPage loginAs(String user, String pass)          { submit(user, pass); return new ProductsPage(); }
    public LoginPage loginExpectingError(String user, String pass) { submit(user, pass); return this; }
    private void submit(String user, String pass) { type(emailInput, user); type(passwordInput, pass); click(signInButton); }
}
```

```java
loginAsShopper().getHeader().signOut();      // ProductsPage → HeaderComponent → LoginPage
```

| Action | Returns |
|---|---|
| Opens another page | `new NextPage()` |
| Stays on the page | `this` |
| Reads something | `String`, `int`, `boolean` |

- Same action, two outcomes = two methods (`loginAs`, `loginExpectingError`). Shared steps go in a private method.
- A constructor has no return type. `public void ProductsPage()` is a method, so its wait would never run.
- **POM vs PageFactory:** POM is the design pattern (one class per page). PageFactory is one Selenium helper (`@FindBy`) for finding elements in it.
- **Locator choice:** `data-testid` first. It exists only for testing, so a redesign does not break it.
- **Failure** = an assert was wrong, maybe a real bug. **Error** = the test broke first (locator, timeout, setup).
- **Secrets** come from environment variables, never from code or properties files:

```java
String value = System.getenv(name);
if (value == null || value.isBlank()) throw new IllegalStateException("Environment variable not set: " + name);
```

- `System.getenv("X")` = `export X=...` (secrets). `System.getProperty("x")` = `-Dx=...` (run options).
- Strings: `==` compares objects, `.equals()` compares text.
- **Q: Why do your page methods return pages?** "The method returns the page the user lands on, so tests chain naturally and the compiler only offers actions that exist on that page. The new page waits for itself in its constructor."
- **Q: Where do you store passwords?** "Tests read them from environment variables. Locally I export them; in CI they come from the tool's secret store, such as GitHub Secrets or Jenkins Credentials. A missing one fails at once and names the variable."

## 10. Components

- **Component** = a part shared by many pages (header, menu, table). Its locators exist once, in its own class.
- `LoginPage` **is a** `BasePage` (inheritance). Every page **has a** `HeaderComponent` (composition).

```java
public class HeaderComponent extends BaseComponent {
    public String getEnvironment() { return getText(environmentBadge); }
    public LoginPage signOut() {
        wait.ignoring(ElementNotInteractableException.class).until(d -> {   // retry hover + click together
            hover(accountMenu);
            d.findElement(logOutButton).click();
            return true;
        });
        return new LoginPage();
    }
}
```

- Returning `new LoginPage()` also waits for the login page, so no extra wait is needed.
- **Hover menus are flaky in visible browsers:** if the mouse leaves the menu, it closes. Your own cursor can do that while tests run. Fix: retry hover and click **together**, and run headless in CI. (Clicking the menu button closed it again, so hover it.)
- **Q: How did you debug a flaky test?** "A sign-out test failed about 1 time in 10. I repeated it many times in parallel, then moved the mouse off the menu on purpose and got the same error. I made hover and click one retried step, and it passed 31 of 31, visible and headless."
- **Q: Inheritance or composition?** "Pages inherit waits and actions. Shared parts like the header are separate components that pages have, so a header change is fixed once."
- **Q: Why one check per test?** "The test name tells me what broke, and one failure does not hide the next check."
- **Q: How do you investigate a timeout?** "I compare what it waited for with what it found. The current text or URL shows which page the browser was really on."

## 11. Authentication design (UI + API, parallel, machines, environments)

> Learn this one by heart. Code is built in Task 16 (TokenManager) and Task 18 (UI login by cookie).

**Idea:** log in **once by API**, keep the token, reuse it everywhere.

```text
secrets (env variables) → TokenManager → POST /api/auth/login (once per user)
                               │ token
                ┌──────────────┴──────────────┐
          API tests                        UI tests
  Authorization: Bearer <token>     cookie session=<token>, then open the page
```

```java
private static final ConcurrentMap<String, String> TOKENS = new ConcurrentHashMap<>();

public static String getToken(String user) {
    return TOKENS.computeIfAbsent(user, AuthApi::login);   // thread-safe: only the first caller logs in
}
```

| Situation | How it works |
|---|---|
| **UI** | Open the site, add the `session` cookie, open the page. No login form |
| **API** | One shared request setup adds the `Bearer` header. Tests never handle tokens |
| **Parallel** | `computeIfAbsent` = one login per user, even if many threads ask at once |
| **Selenium Grid** | Login runs where the tests run. Only the cookie goes to the remote browser |
| **Several CI machines** | Each machine logs in for itself. Never share a token file between machines |
| **QA and UAT** | Each run has its own URL, secrets and tokens. A QA token is never used on UAT |
| **Token expires** | Save the expiry time with the token and log in again shortly before it |

**Can tests share a user?**
- Test only **reads** → share the user and the token.
- Test **changes** data (cart, orders) → its own user, created by API, deleted afterwards.
- App allows only **one session per user** → a pool of users, one per thread.

**Tried on this app:** 6 parallel browsers plus API calls = **1 login call**. API login about 0.2 s, UI login about 0.8 s.

- Keep 2 or 3 tests that use the real login form. Everything else skips it.
- Playwright does the same thing with `storageState`: log in once, save cookies, reuse them.
- **Q: How do you handle authentication in your framework?** "I log in once per user through the API and cache the token in a thread-safe `TokenManager`. API tests send it as a Bearer header; UI tests add it as a session cookie and skip the login page. It works in parallel because the cache allows one login per user. Each CI machine and each environment gets its own token from its own secrets. Tests that change data use their own user, so they never affect each other."
- **Q: How do you pass the token without repeating code?** "One request specification adds it. Tests only say which user they are."
- **Q: What if the token expires during the run?** "I store its expiry time and get a new one shortly before that, inside `TokenManager`. Tests do not notice."

## My mistakes to remember

| Mistake | Lesson |
|---|---|
| `init git` | Program first: `git init` |
| Copied with `folder/*`, lost `.env` | `*` skips hidden files |
| Ran `mvn` in the root folder | Go to the folder with `pom.xml` |
| Class outside its package folder | Folder path must match `package` |
| Checked null before reading the file | Look everywhere first, then check null |
| `default -> new ChromeDriver()` | A wrong setting must fail, not guess |
| `throw IllegalStateException;` | Throw an object: `throw new X("message")` |
| Called `getDriver()` in `finally` | It threw and hid the real error |
| `WebDriver driver` field in `BaseTest` | Shared by the whole class, breaks in parallel |
| `assertEquals(a.equals(b), true)` | Use `assertEquals(actual, expected)` to see both values |
| `By.id("[data-testid=...]")` | `By.id` takes only the id. Attributes need `cssSelector` |
| `public void ProductsPage()` | `void` makes it a method, so the wait never ran |
| `value != ""` | Use `isBlank()`. An empty password got through and caused a 10-second timeout |
| `value == null && value.isBlank()` | "Missing **or** blank" needs `\|\|`. With `&&`, null crashes and blank gets through |
| `HeaderTest extends BasePage` | A test extends `BaseTest`, never a page. TestNG creates the class before `setUp()`, so no driver existed and no tests ran |
