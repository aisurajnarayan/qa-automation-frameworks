package com.demoshop.tests;

import com.demoshop.base.BaseTest;
import com.demoshop.pages.LoginPage;
import org.testng.Assert;
import org.testng.annotations.Test;

public class LoginPageTest extends BaseTest {

    @Test
    public void loginPageShowsCorrectTitle() {
        Assert.assertEquals(driver().getTitle(),"Sign in · Demo Shop");
    }

    @Test
    public void wrongPasswordShowsError(){
        LoginPage loginPage = new LoginPage();
        loginPage.loginAs("shopper@demo.test", "wrong");
        Assert.assertEquals(loginPage.getErrorMessage(),"Email or password is wrong");
    }

    @Test
    public void emptyLoginShowsError(){
        LoginPage loginPage = new LoginPage();
        loginPage.loginAs("", "");
        Assert.assertEquals(loginPage.getErrorMessage(),"Enter your email and password");
    }
}
