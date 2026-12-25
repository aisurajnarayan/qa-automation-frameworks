package com.demoshop.driver;

import com.demoshop.config.ConfigManager;
import org.openqa.selenium.WebDriver;
import org.openqa.selenium.chrome.ChromeDriver;
import org.openqa.selenium.chrome.ChromeOptions;
import org.openqa.selenium.edge.EdgeDriver;
import org.openqa.selenium.edge.EdgeOptions;

public final class DriverFactory {

    private DriverFactory() { }

    public static WebDriver createDriver() {

        String browser = ConfigManager.get("browser").toLowerCase();

        WebDriver driver = switch (browser) {
            case "chrome" -> new ChromeDriver(chromeOptions());
            case "edge" -> new EdgeDriver(edgeOptions());
            default -> throw new IllegalArgumentException("Unsupported browser: " + browser);
        };

        driver.manage().window().maximize();
        return driver;
    }

    private static ChromeOptions chromeOptions() {
        ChromeOptions options = new ChromeOptions();
        if (Boolean.parseBoolean(ConfigManager.get("headless"))) {
            options.addArguments("--headless=new", "--window-size=1920,1080");
        }
        return options;
    }

    private static EdgeOptions edgeOptions() {
        EdgeOptions options = new EdgeOptions();
        if (Boolean.parseBoolean(ConfigManager.get("headless"))) {
            options.addArguments("--headless=new", "--window-size=1920,1080");
        }
        return options;
    }
}