package com.demoshop.tests;

import com.demoshop.base.BaseTest;
import org.testng.Assert;
import org.testng.annotations.Test;

public class LoginPageTest extends BaseTest {

    @Test
    public void loginPageShowsCorrectTitle() {
        Assert.assertEquals(driver().getTitle(),"Sign in · Demo Shop");
    }
}
