package com.demoshop.components;

import com.demoshop.config.ConfigManager;
import com.demoshop.driver.DriverManager;
import org.openqa.selenium.By;
import org.openqa.selenium.WebDriver;
import org.openqa.selenium.WebElement;
import org.openqa.selenium.interactions.Actions;
import org.openqa.selenium.support.ui.ExpectedConditions;
import org.openqa.selenium.support.ui.WebDriverWait;

import java.time.Duration;

public abstract class BaseComponent {
    protected final WebDriver driver;
    protected final WebDriverWait wait;

    protected BaseComponent() {
        driver = DriverManager.getDriver();
        long seconds = Long.parseLong(ConfigManager.get("timeout.seconds"));
        wait = new WebDriverWait(driver, Duration.ofSeconds(seconds));
    }

    protected WebElement waitForVisible (By locator){
        return wait.until(ExpectedConditions.visibilityOfElementLocated(locator));
    }

    protected void click (By locator){
        wait.until(ExpectedConditions.elementToBeClickable(locator)).click();
    }

    protected void type (By locator, String text){
        WebElement element = waitForVisible(locator);
        element.clear();
        element.sendKeys(text);
    }
    protected String getText(By locator){
        return waitForVisible(locator).getText();
    }

    protected void hover(By locator){
        WebElement element = waitForVisible(locator);
        new Actions(driver).moveToElement(element).perform();
    }
}
