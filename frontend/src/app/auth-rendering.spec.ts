import { ApplicationRef, provideZonelessChangeDetection } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';

/**
 * Regression test for the sign-in screen staying on "Please wait..." after the server answered.
 * Bootstraps the real application zoneless, exactly like main.ts, so the view must re-render
 * after HTTP callbacks without any help from the test.
 */
describe('Auth screen rendering after HTTP responses', () => {
  let appRef: ApplicationRef;
  let http: HttpTestingController;
  let host: HTMLElement;

  beforeEach(async () => {
    sessionStorage.clear();
    host = document.createElement('app-root');
    document.body.appendChild(host);
    appRef = await bootstrapApplication(AppComponent, {
      providers: [provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting()]
    });
    http = appRef.injector.get(HttpTestingController);
    await appRef.whenStable();
  });

  afterEach(() => {
    http.verify();
    appRef.destroy();
    host.remove();
    sessionStorage.clear();
  });

  function app(): AppComponent {
    return appRef.components[0].instance as AppComponent;
  }

  function page(): HTMLElement {
    return document.querySelector('app-root') as HTMLElement;
  }

  it('shows the error and re-enables the button when sign-in is rejected', async () => {
    app().authEmail = 'nobody@example.test';
    app().authPassword = 'stub-test-password-1';
    app().submitAuth();

    http.expectOne('/api/auth/login').flush({ error: 'Invalid email or password.' }, { status: 401, statusText: 'Unauthorized' });
    await appRef.whenStable();

    expect(page().querySelector('.auth-card .error')?.textContent).toContain('Could not authenticate');
    expect(page().querySelector('button[type=submit]')?.textContent).not.toContain('Please wait');
  });

  it('leaves the auth screen and shows the directory after a successful registration', async () => {
    app().authRegister = true;
    app().authEmail = 'new.user@example.test';
    app().authPassword = 'long-enough-password';
    app().submitAuth();

    http.expectOne('/api/auth/register').flush({ token: 'test-token' }, { status: 201, statusText: 'Created' });
    await appRef.whenStable();
    http.expectOne(req => req.url === '/api/employees').flush([
      { id: '6f1c2a9e-0b7d-4e55-9a3f-1d2c3b4a5e61', firstName: 'Loaded', lastName: 'FromApi', email: 'loaded.fromapi@example.test', department: 'Engineering', jobTitle: 'Developer', salary: 80000 }
    ]);
    await appRef.whenStable();

    expect(page().querySelector('.auth-card')).toBeNull();
    expect(page().textContent).toContain('FromApi');
  });
});
