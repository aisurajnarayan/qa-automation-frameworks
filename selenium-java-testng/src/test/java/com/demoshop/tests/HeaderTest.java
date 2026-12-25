package com.demoshop.tests;

import com.demoshop.base.BaseTest;
import com.demoshop.config.ConfigManager;
import org.testng.Assert;
import org.testng.annotations.Test;

public class HeaderTest extends BaseTest {
    @Test
    public void headerShowsCurrentEnvironment(){
        String environment = loginAsShopper().getHeader().getEnvironment();
        Assert.assertEquals(environment.toLowerCase(),ConfigManager.getEnvironment());
    }

    @Test
    public void signOutReturnsToLoginPage(){
        loginAsShopper().getHeader().signOut();
        Assert.assertEquals(driver().getCurrentUrl().contains("/login"), true);
    }
}
