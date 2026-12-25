package com.demoshop.driver;

import com.demoshop.config.ConfigManager;
import org.openqa.selenium.WebDriver;
import org.openqa.selenium.chrome.ChromeDriver;
import org.openqa.selenium.edge.EdgeDriver;

public final class DriverFactory {

    private DriverFactory() { }

    public static WebDriver createDriver() {
        String browser = ConfigManager.get("browser").toLowerCase();

        WebDriver driver = switch (browser) {
            case "chrome" -> new ChromeDriver();
            case "edge" -> new EdgeDriver();
            default -> throw new IllegalArgumentException("Unsupported browser: " + browser);
        };

        driver.manage().window().maximize();
        return driver;
    }
}