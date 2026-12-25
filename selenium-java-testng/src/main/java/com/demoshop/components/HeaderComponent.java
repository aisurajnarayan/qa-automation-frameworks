package com.demoshop.components;

import com.demoshop.pages.LoginPage;
import org.openqa.selenium.By;
import org.openqa.selenium.ElementNotInteractableException;
import org.openqa.selenium.support.ui.ExpectedConditions;

public class HeaderComponent extends BaseComponent {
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

    public LoginPage signOut() {
        wait.ignoring(ElementNotInteractableException.class).until(d -> {
            hover(accountMenu);
            d.findElement(logOutButton).click();
            return true;
        });
        return new LoginPage();
    }

}
