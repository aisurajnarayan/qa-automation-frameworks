package com.demoshop.config;

import org.testng.Assert;
import org.testng.annotations.Test;

public class ConfigManagerTest {

    @Test
    public void baseUrlIsLoadedForSelectedEnvironment() {
        String url = ConfigManager.getBaseURL();
        System.out.println("Running against: " + url);
        Assert.assertEquals(url.startsWith("http"),true);
    }

    @Test(expectedExceptions = IllegalArgumentException.class)
    public void wrongKeyThrowsIllegalArgument() {
        ConfigManager.get("wrongKey");
    }
}