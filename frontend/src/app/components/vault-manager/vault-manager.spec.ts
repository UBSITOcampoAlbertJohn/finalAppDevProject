import { ComponentFixture, TestBed } from '@angular/core/testing';
import { VaultManagerComponent } from './vault-manager';

describe('VaultManagerComponent', () => {
  let component: VaultManagerComponent;
  let fixture: ComponentFixture<VaultManagerComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VaultManagerComponent]
    }).compileComponents();

    fixture = TestBed.createComponent(VaultManagerComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});