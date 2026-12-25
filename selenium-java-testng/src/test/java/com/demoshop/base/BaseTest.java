package com.demoshop.base;

import com.demoshop.config.ConfigManager;
import com.demoshop.driver.DriverManager;
import com.demoshop.pages.LoginPage;
import com.demoshop.pages.ProductsPage;
import org.openqa.selenium.WebDriver;
import org.testng.annotations.AfterMethod;
import org.testng.annotations.BeforeMethod;

public abstract class BaseTest {

    @BeforeMethod (alwaysRun = true)
    public void setUp() {
        DriverManager.startDriver();
        driver().get(ConfigManager.getBaseURL());
    }
    @AfterMethod(alwaysRun = true)
    public void tearDown() {
        DriverManager.quitDriver();
    }

    protected WebDriver driver() {
        return DriverManager.getDriver();
    }

    protected ProductsPage loginAsShopper() {
        return new LoginPage().loginAs(
                ConfigManager.getSecret("SHOPPER_USERNAME"),
                ConfigManager.getSecret("SHOPPER_PASSWORD"));
    }
}
