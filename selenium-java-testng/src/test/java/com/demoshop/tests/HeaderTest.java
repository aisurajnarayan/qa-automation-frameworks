package com.demoshop.tests;

import com.demoshop.base.AuthenticatedTest;
import com.demoshop.base.BaseTest;
import com.demoshop.config.ConfigManager;
import com.demoshop.pages.LoginPage;
import com.demoshop.pages.ProductsPage;
import org.openqa.selenium.support.ui.ExpectedConditions;
import org.testng.Assert;
import org.testng.annotations.Test;

public class HeaderTest extends AuthenticatedTest {
    @Test
    public void headerShowsCurrentEnvironment(){
        String environment = new ProductsPage().getHeader().getEnvironment();
        Assert.assertEquals(environment.toLowerCase(),ConfigManager.getEnvironment());
    }

    @Test
    public void signOutReturnsToLoginPage(){
        new ProductsPage().getHeader().signOut();
        Assert.assertEquals(driver().getCurrentUrl().contains("/login"), true);
    }
}
