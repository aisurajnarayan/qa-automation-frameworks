# Selenium + Java + TestNG: Cheat Sheet

> Read top to bottom to rebuild the framework. **Say it** lines are interview answers.

## 1. Project structure

```text
selenium-java-testng/
├── pom.xml
└── src/
    ├── main/java        reusable framework code (config, driver, pages)
    ├── main/resources   config/qa.properties, config/uat.properties
    └── test/java        BaseTest and test classes
```

- Has `@Test` or directly supports a test class → `test`. Reusable tool → `main`.
- Tests can use `main`. `main` cannot use tests.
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
- Selenium Manager (built into Selenium) finds the browser driver. No manual ChromeDriver download.
- **Say it:** "The factory creates the browser and the manager stores it in a `ThreadLocal`. Each thread has its own driver, so parallel tests do not affect each other. After each test I call `quit()` and `remove()`."

## 7. BaseTest

- Every UI test needs start, open URL, quit. Write it **once** in `BaseTest`; tests just `extends BaseTest`.

```java
public abstract class BaseTest {
    @BeforeMethod(alwaysRun = true)
    public void setUp()    { DriverManager.startDriver(); driver().get(ConfigManager.getBaseURL()); }

    @AfterMethod(alwaysRun = true)
    public void tearDown() { DriverManager.quitDriver(); }

    protected WebDriver driver() { return DriverManager.getDriver(); }   // method, NOT a field
}
```

- `abstract` = only for extending, never run by itself.
- `@BeforeMethod` = before **every test**: fresh browser, tests do not affect each other. `@BeforeClass` = once per class: faster, but tests share cookies and state.
- `alwaysRun = true`: teardown runs even if setup fails; setup runs even when only one group is executed.
- **No `WebDriver driver` field.** TestNG makes **one object per class**, so parallel tests in that class overwrite it. Tried it: field = 1 of 2 failed, method = 2 of 2 passed.
- **Say it (pass alone, fail in parallel):** "Usually shared state, like a static driver or a driver field in the base class. I keep the driver in a `ThreadLocal` and always read it through a method."

## 8. BasePage + waits

- `BaseTest` removes repeated code from **tests**. `BasePage` removes it from **pages**: every action goes through one class, with the wait built in.

```java
public abstract class BasePage {
    protected final WebDriver driver;
    protected final WebDriverWait wait;          // created in the constructor, timeout from config

    protected WebElement waitForVisible(By l) { return wait.until(ExpectedConditions.visibilityOfElementLocated(l)); }
    protected void click(By l)                { wait.until(ExpectedConditions.elementToBeClickable(l)).click(); }
    protected void type(By l, String text)    { WebElement e = waitForVisible(l); e.clear(); e.sendKeys(text); }
    protected String getText(By l)            { return waitForVisible(l).getText(); }
}
```

| Wait | Verdict |
|---|---|
| `Thread.sleep` | Always waits the full time, even if ready |
| Implicit | One global setting, only waits for the element to exist. Never mix with explicit |
| **Explicit** | Waits for a specific condition, continues as soon as it is met |

- Driver field is fine in a **page** (each test makes its own page object), not in `BaseTest` (one object shared by the class).
- `abstract` = must be extended (`BaseTest`, `BasePage`). `final` + private constructor = cannot be extended or created (`ConfigManager`, `DriverFactory`, `DriverManager`).
- Abstract class, not interface: `BasePage` has fields and a constructor. An interface cannot.
- **Say it (flaky tests):** "I use explicit waits inside `BasePage`, so every action waits for the right condition. I never use `Thread.sleep`, and each test gets its own browser and data."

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
