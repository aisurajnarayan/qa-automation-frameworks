package com.demoshop.base;

import com.demoshop.config.ConfigManager;
import com.demoshop.pages.LoginPage;
import com.demoshop.pages.ProductsPage;
import org.testng.annotations.BeforeMethod;

public abstract class AuthenticatedTest extends BaseTest{

    @BeforeMethod(alwaysRun = true)
    public void login(){
        LoginPage loginPage = new LoginPage();
        loginPage.loginAs(ConfigManager.getSecret("SHOPPER_USERNAME"), ConfigManager.getSecret("SHOPPER_PASSWORD"));
        new ProductsPage();
    }
}
