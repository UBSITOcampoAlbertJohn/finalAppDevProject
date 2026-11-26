import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BrowseVault } from './browse-vault';

describe('BrowseVault', () => {
  let component: BrowseVault;
  let fixture: ComponentFixture<BrowseVault>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BrowseVault],
    }).compileComponents();

    fixture = TestBed.createComponent(BrowseVault);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
