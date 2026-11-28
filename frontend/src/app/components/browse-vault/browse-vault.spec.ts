import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { BrowseVaultComponent } from './browse-vault';

describe('BrowseVaultComponent', () => {
  let component: BrowseVaultComponent;
  let fixture: ComponentFixture<BrowseVaultComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BrowseVaultComponent],
      providers: [provideRouter([]), provideHttpClient()],
    }).compileComponents();

    fixture = TestBed.createComponent(BrowseVaultComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});