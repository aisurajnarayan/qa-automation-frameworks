package com.demoshop.components;

import com.demoshop.pages.BasePage;
import org.openqa.selenium.By;
import org.openqa.selenium.support.ui.ExpectedCondition;
import org.openqa.selenium.support.ui.ExpectedConditions;

public class HeaderComponent extends BasePage {
    private final By cartCount = By.cssSelector("[data-testid='cart-count']");
    private final By environmentBadge = By.cssSelector("[data-testid='env-badge']");
    private final By accountMenu = By.cssSelector("[data-testid='account-menu']");
    private final By logOutButton = By.id("logout");

    public int getCartCount(){
        return Integer.parseInt(getText(cartCount));
    }

    public String getEnvironment(){
        return getText(environmentBadge);
    }

    public void signOut(){
        hover(accountMenu);
        click(logOutButton);
        wait.until(ExpectedConditions.urlContains("/login"));
    }

}
