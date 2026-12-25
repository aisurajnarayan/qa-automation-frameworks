package com.demoshop.driver;

import com.demoshop.config.ConfigManager;
import org.testng.Assert;
import org.testng.annotations.Test;

public class DriverManagerTest {
    @Test(threadPoolSize = 2, invocationCount = 2)
    public void separateBrowserPerThread(){
        try{
            DriverManager.startDriver();
            DriverManager.getDriver().get(ConfigManager.getBaseURL());
            System.out.println(Thread.currentThread().threadId() + " -> " + DriverManager.getDriver());
            Assert.assertEquals(DriverManager.getDriver().getCurrentUrl().startsWith(ConfigManager.getBaseURL()), true);
        }
        finally{
            DriverManager.quitDriver();
        }
    }
}
