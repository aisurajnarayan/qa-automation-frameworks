package com.demoshop.driver;

import org.openqa.selenium.WebDriver;

public final class DriverManager {
    private static final ThreadLocal<WebDriver> DRIVER = new ThreadLocal<>();
    private DriverManager () { }

    public static void startDriver(){
        DRIVER.set(DriverFactory.createDriver());
    }

    public static WebDriver getDriver() {
        WebDriver driver = DRIVER.get();
        if(driver!=null){
            return driver;
        } else throw new IllegalStateException("Driver not started. Call startDriver() first.");
    }

    public static void quitDriver() {
        WebDriver driver = DRIVER.get();
        if(driver!=null){
            driver.quit();
            DRIVER.remove();
        }
    }
}
