package com.demoshop.tests;

import com.demoshop.base.BaseTest;
import com.demoshop.config.ConfigManager;
import com.demoshop.pages.LoginPage;
import com.demoshop.pages.ProductsPage;
import org.testng.Assert;
import org.testng.annotations.Test;

public class LoginPageTest extends BaseTest {

    @Test
    public void loginPageShowsCorrectTitle() {
        Assert.assertEquals(driver().getTitle(),"Sign in · Demo Shop");
    }

    @Test
    public void wrongPasswordShowsError(){
        LoginPage loginPage = new LoginPage().loginExpectingError("shopper@demo.test", "wrong");
        Assert.assertEquals(loginPage.getErrorMessage(),"Email or password is wrong");
    }

    @Test
    public void emptyLoginShowsError(){
        LoginPage loginPage = new LoginPage().loginExpectingError("", "");
        Assert.assertEquals(loginPage.getErrorMessage(),"Enter your email and password");
    }

    @Test
    public void validLoginOpensProductsPage() {
        Assert.assertEquals(loginAsShopper().getHeading(), "Products");
    }
}
