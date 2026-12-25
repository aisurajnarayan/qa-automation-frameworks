package com.demoshop.pages;

import com.demoshop.components.BaseComponent;
import com.demoshop.components.HeaderComponent;
import org.openqa.selenium.JavascriptExecutor;
import org.openqa.selenium.support.ui.ExpectedConditions;

public abstract class BasePage extends BaseComponent {

    protected BasePage(String path) {
        wait.until(ExpectedConditions.urlContains(path));
        wait.until(d -> "complete".equals(
                ((JavascriptExecutor) d).executeScript("return document.readyState")));
    }

    public HeaderComponent getHeader() {
        return new HeaderComponent();
    }
}